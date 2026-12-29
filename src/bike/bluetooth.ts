import { BaseAdapter } from './types';
import { CadenceTracker, hex, parseMeasurement, shortUUID, type Measurement, type ResistanceFormat } from './parsers';
import { standardUUID, type GattCharacteristic, type GattDevice, type GattServer, type GattService, type GattTransport } from './gatt';
import { forgetBike, getSavedBike, saveBike } from './remembered';

export const SERVICES = [0x1826, 0x1818, 0x1816, 0x180d, 0x180f];
const KNOWN = new Set(['2ad2', '2a63', '2a5b', '2a37', '2a19']);
const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 15000, 15000, 15000];
const TELEMETRY_GAP_MS = 10000;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
export interface DiagnosticEntry { elapsedMs: number; kind: string; service?: string; characteristic?: string; hex?: string; values?: Measurement; message?: string; browserDetail?: string; }
export interface CharacteristicInfo { key: string; service: string; uuid: string; read: boolean; notify: boolean; indicate: boolean; subscribed: boolean; standard: boolean; }
function errorFields(error: unknown) {
  // Native browser bridges may reject with strings or plain objects, not JS Errors.
  const object = error && typeof error === 'object' ? error as { name?: unknown; message?: unknown } : undefined;
  return { name: typeof object?.name === 'string' ? object.name : '', message: typeof error === 'string' ? error : typeof object?.message === 'string' ? object.message : '' };
}
export function localBluetoothErrorDetail(error: unknown): string {
  const { name, message } = errorFields(error);
  return ([name, message].filter(Boolean).join(': ') || 'Browser supplied no error details.').replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 600);
}
export function bluetoothError(error: unknown): string {
  const { name } = errorFields(error);
  switch (name) {
    case 'NotFoundError': return 'Device selection cancelled, or the requested service is unavailable.';
    case 'SecurityError': case 'NotAllowedError': return 'Bluetooth permission denied or service access blocked. Check browser and iOS permissions, HTTPS, and requested service UUIDs.';
    case 'NetworkError': return 'Bluetooth connection lost or GATT operation failed. Wake the bike, close other bike apps, and reconnect.';
    case 'NotSupportedError': return 'This Bluetooth operation is unsupported by the browser or device.';
    case 'TypeError': return 'Bluetooth request rejected as an invalid or unsupported API call. Check the local browser detail and try the picker-only test.';
    case 'InvalidStateError': return 'Bluetooth is not ready, or this call is not allowed in the current browser state. Check Bluetooth access for Bluefy and retry from a fresh page.';
    default: return 'Bluetooth operation failed. Confirm browser support, permissions, and bike availability.';
  }
}
export class BluetoothBike extends BaseAdapter {
  resistanceFormat: ResistanceFormat = getSavedBike()?.resistanceFormat ?? 'auto';
  entries: DiagnosticEntry[] = [];
  characteristics: CharacteristicInfo[] = [];
  private started = Date.now();
  private device?: GattDevice;
  private preferredDevice?: GattDevice;
  private savedPickerNeeded = false;
  private session = 0;
  private extraServices: string[] = [];
  private connectedAt?: number;
  private lastWorkoutAt?: number;
  private telemetryTimer?: ReturnType<typeof setTimeout>;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private waitingDevice?: GattDevice;
  private workoutKey?: string;
  private refreshing = false;
  private reconnectAttempts = 0;
  private optInSubscriptions = new Set<string>();
  private active = new Map<string, GattCharacteristic>();
  private handlers = new Map<string, EventListener>();
  private trackers = new Map<string, CadenceTracker>();
  constructor(private readonly nativeTransport?: GattTransport) { super(); }

  onDiagnostics?: () => void;
  private log(entry: Omit<DiagnosticEntry, 'elapsedMs'>) {
    this.entries.push({ elapsedMs: Date.now() - this.started, ...entry });
    if (this.entries.length > 800) this.entries.shift();
    this.onDiagnostics?.();
  }
  getSavedBike = getSavedBike;
  setResistanceFormat(format: ResistanceFormat) {
    this.resistanceFormat = format; this.trackers.clear();
    const saved = getSavedBike(); if (saved) saveBike({ ...saved, resistanceFormat: format });
    this.emit({ ...this.state, sample: { timestamp: 0 }, dataWarning: undefined, notice: 'Parser updated. Waiting for a fresh measurement.' });
    this.log({ kind: 'parser-config', message: `FTMS resistance layout changed to ${format}. No device writes.` });
  }
  forgetSavedBike() { forgetBike(); this.preferredDevice = undefined; this.savedPickerNeeded = false; this.onDiagnostics?.(); }
  async connect(extraServices: string[] = [], pickerOnly = false, reconnectSaved = false) {
    const transport = this.nativeTransport ?? navigator.bluetooth;
    if (!this.nativeTransport && !window.isSecureContext) { this.fail('Bluetooth requires HTTPS (or localhost for desktop development).'); return; }
    if (!transport || typeof transport.requestDevice !== 'function') { this.fail('Web Bluetooth device selection is unavailable. On iPhone, open this HTTPS page in Bluefy; simulation remains available.'); return; }
    this.disconnect();
    const session = ++this.session;
    this.entries = []; this.started = Date.now();
    this.emit({ status: 'connecting', sample: { timestamp: 0 } });
    let stage = 'device selection (before GATT connection)';
    try {
      const saved = reconnectSaved ? getSavedBike() : undefined;
      if (reconnectSaved && !saved) { this.fail('No saved bike is available. Choose your bike once with Connect Bluetooth bike.'); return; }
      if (saved) { extraServices = saved.extraServices; this.resistanceFormat = saved.resistanceFormat; }
      this.log({ kind: 'connection-stage', message: pickerOnly ? 'Requesting picker only; no optional services and no GATT connection.' : 'Requesting device picker with standard optional services as full UUID strings.' });
      // No awaits before requestDevice: invoked directly from the Connect click.
      // Full UUID strings avoid relying on short-number normalization in native bridges.
      const optionalServices = [...SERVICES.map(standardUUID), ...extraServices];
      if (saved && this.nativeTransport?.savedDevice) {
        this.extraServices = extraServices;
        const device = this.nativeTransport.savedDevice(saved, optionalServices);
        this.emit({ status: 'reconnecting', sample: { timestamp: 0 }, notice: 'Looking for your saved bike. Pedal to wake it if needed.' });
        await this.reconnectDevice(device, session);
        return;
      }
      let selection: Promise<GattDevice>;
      if (saved && this.preferredDevice && (!saved.id || this.preferredDevice.id === saved.id)) {
        this.log({ kind: 'reconnect', message: 'Reusing the saved device from this page session.' });
        selection = Promise.resolve(this.preferredDevice);
      } else if (saved?.name && this.savedPickerNeeded) {
        selection = transport.requestDevice({ filters: [{ name: saved.name }], optionalServices });
      } else if (saved && typeof transport.getDevices === 'function') {
        stage = 'saved-device lookup';
        this.log({ kind: 'reconnect', message: 'Looking up the saved bike among browser-authorized devices.' });
        selection = transport.getDevices().then(devices => {
          const matching = saved.id ? devices.find(d => d.id === saved.id) : undefined;
          if (matching) return matching;
          const byName = saved.name ? devices.filter(d => d.name === saved.name) : [];
          if (byName.length === 1) {
            this.log({ kind: 'reconnect', message: 'Identifier changed; reconnecting to the only authorized device with the saved name.' });
            return byName[0];
          }
          throw new DOMException(byName.length > 1 ? 'Several authorized bikes share the saved name. Tap Reconnect saved bike again to choose, or use Choose another bike.' : 'Saved bike is not authorized here. Tap Reconnect saved bike again for a name-filtered picker, or use Choose another bike.', 'NotFoundError');
        }).catch(error => {
          // A new click is needed for the picker after this asynchronous lookup.
          this.savedPickerNeeded = true;
          throw error;
        });
      } else if (saved?.name) {
        // Synchronous picker invocation preserves the user gesture on browsers without getDevices.
        this.log({ kind: 'reconnect', message: 'Saved-device lookup unavailable. Opening a picker filtered to the saved bike name.' });
        selection = transport.requestDevice({ filters: [{ name: saved.name }], optionalServices });
      } else if (saved) {
        this.fail('This browser cannot retrieve the saved bike. Use Choose another bike to select it again.'); return;
      } else selection = transport.requestDevice(pickerOnly ? { acceptAllDevices: true } : { acceptAllDevices: true, optionalServices });
      const device = await selection;
      if (session !== this.session) return;
      if (pickerOnly) {
        const notice = 'Picker test succeeded: a device was selected. No GATT connection or data access was attempted. Use Connect Bluetooth bike for the full diagnostic connection.';
        this.emit({ status: 'disconnected', sample: { timestamp: 0 }, notice });
        this.log({ kind: 'picker-test', message: notice }); return;
      }
      stage = 'GATT connection (after device selection)';
      this.log({ kind: 'connection-stage', message: 'Device selected. Starting GATT connection.' });
      this.extraServices = extraServices;
      const server = await this.openDevice(device, session);
      if (!server || session !== this.session) return;
      this.preferredDevice = device;
      this.savedPickerNeeded = false;
      const remembered = saveBike({ id: device.id, name: device.name ?? undefined, extraServices, resistanceFormat: this.resistanceFormat });
      this.emit({ status: 'connected', sample: { timestamp: 0 }, notice: remembered ? (this.nativeTransport ? 'Bike remembered. SkyCycle will reconnect automatically.' : 'Bike remembered on this browser. Use Reconnect saved bike next time.') : 'Bike connected. Browser storage is unavailable; the preference could not be saved.' });
      stage = 'service discovery';
      this.log({ kind: 'status', message: 'GATT connected. Device name and identifier intentionally omitted.' });
      this.log({ kind: 'parser-config', message: `FTMS resistance layout: ${this.resistanceFormat}. Verify against device documentation.` });
      await this.discover(server, session);
    } catch (e) {
      if (session === this.session) { this.disconnect(); this.fail(`Failed at ${stage}. ${this.nativeTransport ? 'Check Bluetooth access in iOS Settings and wake your bike.' : bluetoothError(e)}`, localBluetoothErrorDetail(e)); }
    }
  }
  private async openDevice(device: GattDevice, session: number) {
    const gatt = device.gatt;
    if (!gatt) throw new DOMException('No GATT', 'NotSupportedError');
    this.device = device;
    device.addEventListener('gattserverdisconnected', this.onDisconnect);
    const server = await gatt.connect();
    if (session !== this.session) {
      if (this.device !== device) gatt.disconnect();
      return;
    }
    this.connectedAt = Date.now();
    return server;
  }
  private async discover(server: GattServer, session: number) {
    const services = new Map<string, GattService>();
    try { for (const service of await server.getPrimaryServices()) services.set(service.uuid, service); }
    catch (e) {
      if (session !== this.session) return;
      this.log({ kind: 'warning', message: `Service enumeration unavailable; probing explicitly requested services. ${bluetoothError(e)}`, browserDetail: localBluetoothErrorDetail(e) });
    }
    for (const id of this.nativeTransport ? [] : [...SERVICES, ...this.extraServices]) {
      if (session !== this.session) return;
      try { const service = await server.getPrimaryService(id); services.set(service.uuid, service); }
      catch (e) {
        if (session !== this.session) return;
        this.log({ kind: 'unavailable', service: String(id), message: `Service discovery: ${bluetoothError(e)}`, browserDetail: localBluetoothErrorDetail(e) });
      }
    }
    for (const service of services.values()) {
      if (session !== this.session) return;
      try {
        for (const c of await service.getCharacteristics()) {
          if (session !== this.session) return;
          const key = `${service.uuid}/${c.uuid}`, p = c.properties, standard = KNOWN.has(shortUUID(c.uuid));
          this.active.set(key, c);
          this.characteristics.push({ key, service: service.uuid, uuid: c.uuid, read: p.read, notify: p.notify, indicate: p.indicate, subscribed: false, standard });
          this.log({ kind: 'characteristic', service: service.uuid, characteristic: c.uuid, message: `read=${p.read}, notify=${p.notify}, indicate=${p.indicate}; write operations disabled` });
          if ((standard || this.optInSubscriptions.has(key)) && (p.notify || p.indicate)) await this.subscribeCharacteristic(key);
          else if (standard && p.read) await this.readCharacteristic(key);
        }
      } catch (e) {
        if (session !== this.session) return;
        this.log({ kind: 'error', service: service.uuid, message: `Characteristic discovery: ${bluetoothError(e)}`, browserDetail: localBluetoothErrorDetail(e) });
      }
    }
    if (session === this.session) this.log({ kind: 'status', message: 'Discovery finished. Only authorized, accessible services are shown; this is not a complete device inventory.' });
  }
  private fail(message: string, browserDetail?: string) { this.emit({ status: 'error', sample: { timestamp: 0 }, error: message, errorDetail: browserDetail }); this.log({ kind: 'error', message, browserDetail }); }
  private consume(key: string, view: DataView, notification = false) {
    const c = this.active.get(key); if (!c) return;
    let values: Measurement | undefined;
    try {
      values = parseMeasurement(c.uuid, view, this.resistanceFormat);
      if (values) {
        let tracker = this.trackers.get(key);
        if (!tracker) { tracker = new CadenceTracker(); this.trackers.set(key, tracker); }
        const cadence = tracker.update(values, Date.now());
        if (cadence !== undefined) values.cadence = cadence;
        const now = Date.now(), sample = { ...this.state.sample, timestamp: now };
        if (values.cadence !== undefined) { sample.cadence = values.cadence; sample.cadenceAt = now; }
        if (values.watts !== undefined) { sample.watts = values.watts; sample.wattsAt = now; }
        if (values.speedKph !== undefined) sample.speedKph = values.speedKph;
        const workout = notification && (values.cadence !== undefined || values.watts !== undefined || values.crankRevolutions !== undefined);
        if (workout) {
          this.lastWorkoutAt = now;
          this.workoutKey = key;
          if (this.telemetryTimer === undefined) this.watchTelemetry();
        }
        this.emit({ status: 'connected', sample, telemetryStale: workout ? undefined : this.state.telemetryStale });
      }
      this.log({ kind: 'measurement', service: c.service.uuid, characteristic: c.uuid, hex: hex(view), values, message: values ? undefined : 'Unknown format: raw bytes only. No protocol assumptions.' });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Invalid standard measurement';
      this.emit({ ...this.state, sample: { timestamp: 0 }, dataWarning: message });
      this.log({ kind: 'parse-error', characteristic: c.uuid, hex: hex(view), message });
    }
  }
  async subscribeCharacteristic(key: string) {
    const c = this.active.get(key), info = this.characteristics.find(i => i.key === key);
    if (!c || !info || this.handlers.has(key)) return;
    const session = this.session;
    // Unknown characteristics are opt-in in the UI. No control-point writes, ever.
    const listener: EventListener = () => { if (c.value) this.consume(key, c.value, true); };
    c.addEventListener('characteristicvaluechanged', listener); this.handlers.set(key, listener);
    try {
      await c.startNotifications();
      if (session !== this.session) return;
      info.subscribed = true;
      if (!info.standard) this.optInSubscriptions.add(key);
      this.onDiagnostics?.();
    } catch (e) {
      if (session !== this.session) return;
      c.removeEventListener('characteristicvaluechanged', listener);
      this.handlers.delete(key);
      this.log({ kind: 'error', characteristic: c.uuid, message: `Notification subscription: ${bluetoothError(e)}`, browserDetail: localBluetoothErrorDetail(e) });
    }
  }
  async readCharacteristic(key: string) {
    const c = this.active.get(key); if (!c) return;
    const session = this.session;
    try {
      const value = await c.readValue();
      if (session === this.session) this.consume(key, value);
    } catch (e) {
      if (session === this.session) this.log({ kind: 'error', characteristic: c.uuid, message: `Characteristic read: ${bluetoothError(e)}`, browserDetail: localBluetoothErrorDetail(e) });
    }
  }
  private watchTelemetry() {
    const since = this.lastWorkoutAt ?? this.connectedAt;
    if (since === undefined) return;
    const remaining = since + TELEMETRY_GAP_MS - Date.now();
    this.telemetryTimer = setTimeout(() => {
      this.telemetryTimer = undefined;
      const gap = Date.now() - (this.lastWorkoutAt ?? since);
      if (gap < TELEMETRY_GAP_MS) {
        this.watchTelemetry();
        return;
      }
      if (this.device?.gatt?.connected === false) { this.onDisconnect(); return; }
      this.emit({ ...this.state, telemetryStale: true });
      this.log({ kind: 'telemetry-gap', message: `No cadence or power notifications for ${seconds(gap)}. No Bluetooth disconnect reported. Page: ${globalThis.document?.visibilityState ?? 'unknown'}.` });
      if (!globalThis.document?.hidden) void this.refreshNotifications();
    }, remaining);
  }
  // Coasting can also stop packets. Re-enable the existing stream once per gap
  // without dropping a healthy connection or installing another listener.
  private async refreshNotifications() {
    const characteristic = this.workoutKey && this.active.get(this.workoutKey);
    if (!characteristic || this.refreshing) return;
    this.refreshing = true;
    const session = this.session;
    try {
      await characteristic.startNotifications();
      if (session === this.session) this.log({ kind: 'reconnect', message: 'Requested workout notifications again after a gap.' });
    } catch (error) {
      if (session !== this.session) return;
      this.log({ kind: 'warning', message: 'Could not refresh workout notifications. ' + bluetoothError(error) });
      if (this.device?.gatt?.connected === false) this.onDisconnect();
      else if (this.device?.gatt?.verifyConnection) {
        try { await this.device.gatt.verifyConnection(); }
        catch { if (session === this.session) this.onDisconnect(); }
      }
    } finally {
      if (session === this.session) this.refreshing = false;
    }
  }
  resumeConnection() {
    if (globalThis.document?.hidden) return;
    if (this.waitingDevice) {
      clearTimeout(this.reconnectTimer);
      this.retryWaitingDevice();
    } else if (this.connectedAt !== undefined && this.device?.gatt?.connected === false) {
      this.onDisconnect();
    } else if (this.connectedAt !== undefined && this.device?.gatt?.verifyConnection) {
      const session = this.session;
      void this.device.gatt.verifyConnection().then(() => {
        if (session === this.session && this.state.telemetryStale) void this.refreshNotifications();
      }, () => {
        if (session === this.session) this.onDisconnect();
      });
    } else if (this.state.telemetryStale) {
      void this.refreshNotifications();
    }
  }
  private retryWaitingDevice = () => {
    this.reconnectTimer = undefined;
    if (!this.waitingDevice || globalThis.document?.hidden) return;
    const device = this.waitingDevice;
    this.waitingDevice = undefined;
    void this.reconnectDevice(device, this.session);
  };
  private cleanup() {
    this.refreshing = false;
    clearTimeout(this.telemetryTimer);
    this.telemetryTimer = undefined;
    this.connectedAt = undefined;
    this.lastWorkoutAt = undefined;
    this.active.forEach((c, key) => { const fn = this.handlers.get(key); if (fn) c.removeEventListener('characteristicvaluechanged', fn); });
    this.active.clear(); this.handlers.clear(); this.trackers.clear(); this.characteristics = [];
    this.device?.removeEventListener('gattserverdisconnected', this.onDisconnect); this.device = undefined;
  }
  private onDisconnect = () => {
    const device = this.device;
    if (!device) return;
    const now = Date.now();
    const linkAge = this.connectedAt === undefined ? undefined : now - this.connectedAt;
    const workoutAge = this.lastWorkoutAt === undefined ? 'none received' : `${seconds(now - this.lastWorkoutAt)} ago`;
    if (linkAge !== undefined && linkAge >= TELEMETRY_GAP_MS) this.reconnectAttempts = 0;
    const recover = linkAge !== undefined || this.reconnectAttempts > 0;
    this.log({ kind: 'disconnect', message: `${this.nativeTransport ? 'iOS' : 'Browser'} reported a Bluetooth disconnect. Link duration: ${linkAge === undefined ? 'still connecting' : seconds(linkAge)}. Last cadence or power packet: ${workoutAge}. Page: ${globalThis.document?.visibilityState ?? 'unknown'}.` });
    ++this.session; this.cleanup();
    if (recover) this.scheduleReconnect(device);
    else this.emit({ status: 'disconnected', sample: { timestamp: 0 }, error: 'Connection closed during setup. Choose your bike again.' });
  };
  private scheduleReconnect(device: GattDevice) {
    const delay = this.nativeTransport
      ? RECONNECT_DELAYS[Math.min(this.reconnectAttempts, RECONNECT_DELAYS.length - 1)]
      : RECONNECT_DELAYS[this.reconnectAttempts];
    if (delay === undefined) {
      this.emit({ status: 'disconnected', sample: { timestamp: Date.now(), cadence: 0, watts: 0 }, error: 'Bike could not reconnect. Keep pedalling and choose your bike again, or use simulation.' });
      this.log({ kind: 'reconnect', message: 'Automatic reconnect attempts exhausted.' });
      return;
    }
    this.waitingDevice = device;
    this.reconnectTimer = setTimeout(this.retryWaitingDevice, delay);
    this.emit({ status: 'reconnecting', sample: { timestamp: Date.now(), cadence: 0, watts: 0 }, notice: 'Bike disconnected. Trying to reconnect automatically.' });
  }
  private async reconnectDevice(device: GattDevice, session: number) {
    const attempt = ++this.reconnectAttempts;
    this.log({ kind: 'reconnect', message: `Automatic reconnect attempt ${attempt}${this.nativeTransport ? '' : ` of ${RECONNECT_DELAYS.length}`}.` });
    try {
      const server = await this.openDevice(device, session);
      if (!server || session !== this.session) return;
      this.log({ kind: 'reconnect', message: 'Bluetooth reconnected. Restoring measurement subscriptions.' });
      await this.discover(server, session);
      if (session !== this.session) return;
      if (this.nativeTransport && !this.characteristics.some(c => c.subscribed && ['2ad2', '2a63', '2a5b'].includes(shortUUID(c.uuid)))) {
        this.log({ kind: 'warning', message: 'No standard cycling measurement notifications are available.' });
      }
      if (this.workoutKey && !this.characteristics.some(c => c.key === this.workoutKey && c.subscribed)) {
        throw new DOMException('Workout subscription unavailable', 'NetworkError');
      }
      // A packet can arrive during discovery. Never overwrite it with an empty sample.
      if (this.lastWorkoutAt === undefined) {
        if (this.workoutKey) this.watchTelemetry();
        this.emit({ status: 'connected', sample: { timestamp: 0 }, notice: 'Bike reconnected. Waiting for fresh measurements.' });
      }
    } catch (e) {
      if (session !== this.session) return;
      ++this.session;
      this.cleanup();
      if (device.gatt?.connected) device.gatt.disconnect();
      this.log({ kind: 'reconnect', message: `Automatic reconnect failed. ${bluetoothError(e)}`, browserDetail: localBluetoothErrorDetail(e) });
      this.scheduleReconnect(device);
    }
  }
  disconnect() {
    ++this.session;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = undefined;
    this.waitingDevice = undefined;
    this.reconnectAttempts = 0;
    this.workoutKey = undefined;
    this.optInSubscriptions.clear();
    const device = this.device; this.cleanup(); device?.gatt?.disconnect();
    this.emit({ status: 'disconnected', sample: { timestamp: Date.now(), cadence: 0, watts: 0 } });
  }
  clearLog() { this.entries = []; this.started = Date.now(); this.onDiagnostics?.(); }
  /** No names, IDs, arbitrary raw vendor payloads, HR or battery data in exports. */
  exportLog() {
    const entries = this.entries.map(e => {
      const safe = ['2ad2', '2a63', '2a5b'].includes(shortUUID(e.characteristic ?? ''));
      const values = e.values ? Object.fromEntries(Object.entries(e.values).filter(([k]) => !k.toLowerCase().includes('heartrate'))) : undefined;
      return { ...e, hex: undefined, browserDetail: undefined, values: safe ? values : undefined, message: e.kind === 'parse-error' ? 'Malformed standard measurement' : e.message };
    });
    return JSON.stringify({ format: 'skycycle-diagnostics-v1', privacy: 'Relative timestamps. No device identifiers or raw payloads; vendor data and heart rate omitted.', entries }, null, 2);
  }
}
