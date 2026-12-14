import { afterEach, describe, expect, it, vi } from 'vitest';
import { BluetoothBike, bluetoothError, localBluetoothErrorDetail } from './bluetooth';
function fixture() {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) });
  const characteristic = Object.assign(new EventTarget(), {
    uuid: '00002ad2-0000-1000-8000-00805f9b34fb', service: { uuid: '00001826-0000-1000-8000-00805f9b34fb' },
    properties: { read: false, notify: true, indicate: false },
    value: new DataView(Uint8Array.from([0x44, 0, 0, 0, 130, 0, 85, 0]).buffer),
    startNotifications: vi.fn().mockResolvedValue(undefined), writeValue: vi.fn()
  });
  const service = { uuid: characteristic.service.uuid, getCharacteristics: vi.fn().mockResolvedValue([characteristic]) };
  const server = { getPrimaryServices: vi.fn().mockRejectedValue(new DOMException('', 'SecurityError')), getPrimaryService: vi.fn(async (id: number) => { if (id === 0x1826) return service; throw new DOMException('', 'NotFoundError'); }), disconnect: vi.fn(), connect: vi.fn() };
  server.connect.mockResolvedValue(server);
  const device = Object.assign(new EventTarget(), { name: 'PRIVATE NAME', id: 'PRIVATE ID', gatt: server });
  const requestDevice = vi.fn().mockResolvedValue(device);
  vi.stubGlobal('window', { isSecureContext: true }); vi.stubGlobal('navigator', { bluetooth: { requestDevice } });
  return { characteristic, device, requestDevice, server };
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
describe('read-only Bluetooth lifecycle', () => {
  it('resets on a link drop and restores notifications without a second picker', async () => {
    vi.useFakeTimers();
    const f = fixture(), bike = new BluetoothBike(); await bike.connect();
    expect(f.requestDevice).toHaveBeenCalledWith(expect.objectContaining({ acceptAllDevices: true, optionalServices: expect.arrayContaining(['00001826-0000-1000-8000-00805f9b34fb', '00001818-0000-1000-8000-00805f9b34fb', '00001816-0000-1000-8000-00805f9b34fb']) }));
    expect(bike.characteristics).toHaveLength(1); expect(f.characteristic.startNotifications).toHaveBeenCalledOnce();
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    expect(bike.getState().sample).toMatchObject({ cadence: 65, watts: 85 });
    expect(f.characteristic.writeValue).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(270000);
    f.device.dispatchEvent(new Event('gattserverdisconnected'));
    expect(bike.getState()).toMatchObject({ status: 'reconnecting', sample: { cadence: 0, watts: 0 } });
    expect(bike.characteristics).toHaveLength(0);
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    expect(bike.getState().status).toBe('reconnecting');
    expect(bike.exportLog()).toContain('Link duration: 270.0s');
    await vi.advanceTimersByTimeAsync(1000);
    expect(f.requestDevice).toHaveBeenCalledOnce();
    expect(f.server.connect).toHaveBeenCalledTimes(2);
    // Initial subscription, one quiet-stream refresh, then link recovery.
    expect(f.characteristic.startNotifications).toHaveBeenCalledTimes(3);
    expect(bike.getState().sample.watts).toBeUndefined();
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    expect(bike.getState()).toMatchObject({ status: 'connected', sample: { cadence: 65, watts: 85 } });
    expect(bike.entries.filter(entry => entry.kind === 'measurement')).toHaveLength(2);
    expect(bike.exportLog()).not.toMatch(/PRIVATE NAME|PRIVATE ID/);
    bike.disconnect();
  });
  it('bounds recovery attempts and cancels a scheduled reconnect after manual disconnect', async () => {
    vi.useFakeTimers();
    const f = fixture(), bike = new BluetoothBike(); await bike.connect();
    f.server.connect.mockRejectedValue(new DOMException('PRIVATE ID', 'NetworkError'));
    f.device.dispatchEvent(new Event('gattserverdisconnected'));
    await vi.advanceTimersByTimeAsync(7000);
    expect(bike.getState().status).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(53000);
    expect(f.server.connect).toHaveBeenCalledTimes(8);
    expect(f.requestDevice).toHaveBeenCalledOnce();
    expect(bike.getState().status).toBe('disconnected');
    expect(bike.getState().error).toContain('could not reconnect');
    expect(bike.exportLog()).not.toMatch(/PRIVATE NAME|PRIVATE ID/);
    f.server.connect.mockResolvedValue(f.server);
    await bike.connect();
    f.device.dispatchEvent(new Event('gattserverdisconnected'));
    bike.disconnect();
    await vi.advanceTimersByTimeAsync(7000);
    expect(f.server.connect).toHaveBeenCalledTimes(9);
  });
  it('saves attempts while hidden and resumes without another picker', async () => {
    vi.useFakeTimers();
    const doc = { hidden: true };
    vi.stubGlobal('document', doc);
    const f = fixture(), bike = new BluetoothBike(); await bike.connect();
    f.device.dispatchEvent(new Event('gattserverdisconnected'));
    await vi.advanceTimersByTimeAsync(90000);
    expect(f.server.connect).toHaveBeenCalledOnce();
    doc.hidden = false;
    bike.resumeConnection(); bike.resumeConnection();
    await vi.advanceTimersByTimeAsync(0);
    expect(f.server.connect).toHaveBeenCalledTimes(2);
    expect(bike.getState().status).toBe('connected');
    expect(f.requestDevice).toHaveBeenCalledOnce();
    bike.disconnect();
  });
  it('detects a missed disconnect on return and retries a failed subscription', async () => {
    vi.useFakeTimers();
    const f = fixture(), bike = new BluetoothBike(); await bike.connect();
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    Object.assign(f.server, { connected: false });
    bike.resumeConnection();
    Object.assign(f.server, { connected: true });
    f.characteristic.startNotifications.mockRejectedValueOnce(new Error());
    await vi.advanceTimersByTimeAsync(1000);
    expect(bike.getState().status).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(2000);
    expect(f.characteristic.startNotifications).toHaveBeenCalledTimes(3);
    expect(bike.getState().status).toBe('connected');
    await vi.advanceTimersByTimeAsync(10000);
    expect(bike.getState().telemetryStale).toBe(true);
    expect(f.characteristic.startNotifications).toHaveBeenCalledTimes(4);
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    expect(bike.getState().telemetryStale).toBeUndefined();
    bike.disconnect();
  });
  it('reports a telemetry gap while the link stays open and clears it when notifications return', async () => {
    vi.useFakeTimers();
    const f = fixture(), bike = new BluetoothBike(); await bike.connect();
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    await vi.advanceTimersByTimeAsync(9000);
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(bike.getState().telemetryStale).toBeUndefined();
    await vi.advanceTimersByTimeAsync(9000);
    expect(bike.getState()).toMatchObject({ status: 'connected', telemetryStale: true });
    expect(f.characteristic.startNotifications).toHaveBeenCalledTimes(2);
    expect(f.server.connect).toHaveBeenCalledOnce();
    expect(bike.entries.filter(entry => entry.kind === 'telemetry-gap')).toHaveLength(1);
    expect(f.server.connect).toHaveBeenCalledOnce();
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    expect(bike.getState().telemetryStale).toBeUndefined();
    bike.disconnect();
    await vi.advanceTimersByTimeAsync(10000);
    expect(bike.entries.filter(entry => entry.kind === 'telemetry-gap')).toHaveLength(1);
  });
  it('discards a late connection after recovery has been cancelled', async () => {
    vi.useFakeTimers();
    const f = fixture(), bike = new BluetoothBike(); await bike.connect();
    let finishConnect!: (server: typeof f.server) => void;
    f.server.connect.mockReturnValueOnce(new Promise(resolve => { finishConnect = resolve; }));
    f.device.dispatchEvent(new Event('gattserverdisconnected'));
    await vi.advanceTimersByTimeAsync(1000);
    bike.disconnect();
    finishConnect(f.server);
    await vi.advanceTimersByTimeAsync(7000);
    expect(f.server.connect).toHaveBeenCalledTimes(2);
    expect(f.characteristic.startNotifications).toHaveBeenCalledOnce();
    expect(bike.getState().status).toBe('disconnected');
  });
  it('reports permission denial and missing browser support explicitly', async () => {
    const f = fixture(); f.requestDevice.mockRejectedValue(new DOMException('SECRET', 'NotAllowedError'));
    const bike = new BluetoothBike(); await bike.connect();
    expect(bike.getState().error).toContain('permission denied'); expect(bike.exportLog()).not.toContain('SECRET');
    vi.stubGlobal('navigator', {}); await bike.connect(); expect(bike.getState().error).toContain('unavailable');
  });
  it('omits raw unknown data and heart rate from downloadable diagnostics', () => {
    const bike = new BluetoothBike();
    bike.entries.push({ elapsedMs: 1, kind: 'measurement', characteristic: 'vendor-uuid', hex: '53 45 43 52 45 54', values: { secret: 123 } });
    bike.entries.push({ elapsedMs: 2, kind: 'measurement', characteristic: '2ad2', hex: 'ff', values: { cadence: 65, heartRate: 140 } });
    const parsed = JSON.parse(bike.exportLog());
    expect(parsed.entries[0].hex).toBeUndefined(); expect(parsed.entries[0].values).toBeUndefined();
    expect(parsed.entries[1].values).toEqual({ cadence: 65 });
  });
  it('bounds diagnostic memory', () => {
    const bike = new BluetoothBike();
    // Exercise the event sink without Bluetooth hardware.
    for (let i = 0; i < 900; i++) (bike as unknown as { log(e: object): void }).log({ kind: 'status' });
    expect(bike.entries).toHaveLength(800);
  });
  it('preserves bridge string errors locally and identifies failure before device selection', async () => {
    const f = fixture(); f.requestDevice.mockRejectedValue('Native bridge failed PRIVATE DATA');
    const bike = new BluetoothBike(); await bike.connect();
    expect(bike.getState().error).toContain('device selection (before GATT connection)');
    expect(bike.getState().errorDetail).toBe('Native bridge failed PRIVATE DATA');
    expect(bike.exportLog()).not.toContain('PRIVATE DATA');
    expect(f.server.connect).not.toHaveBeenCalled();
  });
  it('recognizes plain-object browser errors and distinguishes GATT failure', async () => {
    const f = fixture(); f.server.connect.mockRejectedValue({ name: 'NetworkError', message: 'Native connection error SECRET' });
    const bike = new BluetoothBike(); await bike.connect();
    expect(bike.getState().error).toContain('GATT connection (after device selection)');
    expect(bike.getState().error).toContain('connection lost');
    expect(bike.getState().errorDetail).toContain('SECRET');
    expect(bike.exportLog()).not.toContain('SECRET');
    expect(bluetoothError({ name: 'NotAllowedError' })).toContain('permission denied');
    expect(localBluetoothErrorDetail(undefined)).toContain('no error details');
  });
  it('offers a picker-only test without optional services, GATT or device identifiers', async () => {
    const f = fixture(), bike = new BluetoothBike(); await bike.connect([], true);
    expect(f.requestDevice).toHaveBeenCalledWith({ acceptAllDevices: true });
    expect(f.server.connect).not.toHaveBeenCalled();
    expect(bike.getState().notice).toContain('Picker test succeeded');
    expect(bike.getState().status).toBe('disconnected');
    expect(bike.exportLog()).not.toMatch(/PRIVATE NAME|PRIVATE ID/);
    expect(bike.getSavedBike()).toBeUndefined();
  });
  it('remembers a successful bike locally and reconnects in-session without another picker', async () => {
    const f = fixture(), bike = new BluetoothBike(); await bike.connect();
    expect(bike.getSavedBike()).toMatchObject({ id: 'PRIVATE ID', name: 'PRIVATE NAME' });
    bike.disconnect(); await bike.connect([], false, true);
    expect(f.requestDevice).toHaveBeenCalledOnce(); expect(f.server.connect).toHaveBeenCalledTimes(2);
    expect(bike.exportLog()).not.toMatch(/PRIVATE NAME|PRIVATE ID/);
    bike.forgetSavedBike(); expect(bike.getSavedBike()).toBeUndefined();
  });
  it('retrieves only the exact saved device after reload, even among several devices', async () => {
    const f = fixture(); const first = new BluetoothBike(); await first.connect(); first.disconnect();
    const getDevices = vi.fn().mockResolvedValue([{ id: 'OTHER ID' }, f.device]);
    Object.assign(navigator.bluetooth, { getDevices });
    const reloaded = new BluetoothBike(); await reloaded.connect([], false, true);
    expect(getDevices).toHaveBeenCalledOnce(); expect(f.requestDevice).toHaveBeenCalledOnce();
    expect(reloaded.getState().status).toBe('connected');
  });
  it('falls back to a name-filtered picker when saved-device retrieval is unavailable', async () => {
    const f = fixture(), first = new BluetoothBike(); await first.connect(); first.disconnect();
    const reloaded = new BluetoothBike(); await reloaded.connect([], false, true);
    expect(f.requestDevice).toHaveBeenLastCalledWith(expect.objectContaining({ filters: [{ name: 'PRIVATE NAME' }] }));
    expect(bikeNameInExport(reloaded)).toBe(false);
  });
  it('reconnects by a unique saved name after an identifier changes and remembers the new identifier', async () => {
    const f = fixture(), first = new BluetoothBike(); await first.connect(); first.disconnect();
    f.device.id = 'NEW PRIVATE ID';
    Object.assign(navigator.bluetooth, { getDevices: vi.fn().mockResolvedValue([{ id: 'OTHER', name: 'Another bike' }, f.device]) });
    const reloaded = new BluetoothBike(); await reloaded.connect([], false, true);
    expect(reloaded.getState().status).toBe('connected');
    expect(reloaded.getSavedBike()?.id).toBe('NEW PRIVATE ID');
    expect(f.requestDevice).toHaveBeenCalledOnce();
    expect(reloaded.exportLog()).not.toMatch(/PRIVATE NAME|PRIVATE ID/);
  });
  it('requires a fresh picker click when several authorized bikes share the saved name', async () => {
    const f = fixture(), first = new BluetoothBike(); await first.connect(); first.disconnect();
    f.device.id = 'NEW PRIVATE ID';
    Object.assign(navigator.bluetooth, { getDevices: vi.fn().mockResolvedValue([f.device, { id: 'DUPLICATE', name: f.device.name }]) });
    const reloaded = new BluetoothBike(); await reloaded.connect([], false, true);
    expect(reloaded.getState().status).toBe('error');
    expect(reloaded.getState().errorDetail).toContain('Several authorized bikes');
    expect(f.server.connect).toHaveBeenCalledOnce();
    await reloaded.connect([], false, true);
    expect(f.requestDevice).toHaveBeenLastCalledWith(expect.objectContaining({ filters: [{ name: f.device.name }] }));
    expect(reloaded.getState().status).toBe('connected');
  });
  it('does not silently choose another authorized device or launch a picker after an async lookup', async () => {
    const f = fixture(), first = new BluetoothBike(); await first.connect(); first.disconnect();
    Object.assign(navigator.bluetooth, { getDevices: vi.fn().mockResolvedValue([{ id: 'OTHER ID' }]) });
    const reloaded = new BluetoothBike(); await reloaded.connect([], false, true);
    expect(f.requestDevice).toHaveBeenCalledOnce();
    expect(reloaded.getState().error).toContain('saved-device lookup');
    expect(reloaded.getState().errorDetail).toContain('Choose another bike');
  });
  it('keeps connection usable when browser storage is disabled', async () => {
    fixture(); vi.stubGlobal('localStorage', { getItem: () => { throw new Error('disabled'); }, setItem: () => { throw new Error('disabled'); } });
    const bike = new BluetoothBike(); await bike.connect(); expect(bike.getState().status).toBe('connected');
    expect(bike.getSavedBike()).toBeUndefined();
  });
  it('rejects a misaligned FTMS power packet, clears flight data and saves a live layout correction', async () => {
    const f = fixture(), bike = new BluetoothBike(); bike.resistanceFormat = 'gss2026'; await bike.connect();
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    expect(bike.getState().sample.watts).toBe(85);
    f.characteristic.value = new DataView(Uint8Array.from([0x64, 0, 0, 0, 98, 0, 10, 0, 21, 0]).buffer);
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    expect(bike.getState().dataWarning).toContain('layout mismatch'); expect(bike.getState().sample.watts).toBeUndefined();
    bike.setResistanceFormat('auto'); expect(bike.getSavedBike()?.resistanceFormat).toBe('auto');
    f.characteristic.dispatchEvent(new Event('characteristicvaluechanged'));
    expect(bike.getState().sample).toMatchObject({ cadence: 49, watts: 21 }); expect(bike.getState().dataWarning).toBeUndefined();
    bike.disconnect(); await bike.connect([], false, true); expect(bike.resistanceFormat).toBe('auto');
    expect(f.characteristic.writeValue).not.toHaveBeenCalled();
  });
});
function bikeNameInExport(bike: BluetoothBike) { return /PRIVATE NAME|PRIVATE ID/.test(bike.exportLog()); }
