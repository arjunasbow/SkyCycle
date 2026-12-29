import { Capacitor } from '@capacitor/core';
import { BleClient, type BleCharacteristic } from '@capacitor-community/bluetooth-le';
import { standardUUID, type GattCharacteristic, type GattService, type GattServer, type GattTransport } from './gatt';

export const isIOSApp = Capacitor.getPlatform() === 'ios' && Capacitor.isNativePlatform();

let initialized: Promise<void> | undefined;
async function prepareBluetooth() {
  initialized ??= BleClient.initialize().catch(error => {
    initialized = undefined;
    throw error;
  });
  await initialized;
  if (!await BleClient.isEnabled()) {
    throw new DOMException('Turn on Bluetooth in Settings to connect your bike.', 'NetworkError');
  }
}

class IOSCharacteristic extends EventTarget implements GattCharacteristic {
  value?: DataView;

  constructor(readonly service: GattService, private device: IOSDevice, private info: BleCharacteristic) {
    super();
  }

  get uuid() { return this.info.uuid.toLowerCase(); }
  get properties() { return this.info.properties; }

  readValue() {
    return BleClient.read(this.device.id, this.service.uuid, this.uuid);
  }

  async startNotifications() {
    const link = this.device.link;
    await BleClient.startNotifications(this.device.id, this.service.uuid, this.uuid, value => {
      if (!this.device.connected || this.device.link !== link) return;
      this.value = value;
      this.dispatchEvent(new Event('characteristicvaluechanged'));
    });
  }
}

class IOSDevice extends EventTarget implements GattServer {
  readonly gatt = this;
  connected = false;
  link = 0;
  private registered: boolean;

  constructor(readonly id: string, readonly name: string | undefined, private services: string[], private selectedFromPicker: boolean) {
    super();
    this.registered = selectedFromPicker;
  }

  async connect() {
    const link = ++this.link;
    await prepareBluetooth();
    if (link !== this.link) throw new DOMException('Connection cancelled.', 'AbortError');
    if (!this.selectedFromPicker) {
      this.registered = (await BleClient.getDevices([this.id])).some(device => device.deviceId === this.id);
      if (link !== this.link) throw new DOMException('Connection cancelled.', 'AbortError');
      if (!this.registered) throw new DOMException('iOS cannot find the saved bike. Wake it or choose it again.', 'NotFoundError');
    }
    this.selectedFromPicker = false;
    await BleClient.connect(this.id, () => {
      if (this.link !== link) return;
      this.connected = false;
      ++this.link;
      this.dispatchEvent(new Event('gattserverdisconnected'));
    }, { timeout: 10000, skipDescriptorDiscovery: true, services: this.services });
    if (link !== this.link) throw new DOMException('Connection cancelled.', 'AbortError');
    this.connected = true;
    return this;
  }

  disconnect() {
    ++this.link;
    this.connected = false;
    // The plugin serializes disconnect with any in-flight connect.
    if (this.registered) void BleClient.disconnect(this.id).catch(() => undefined);
  }

  async verifyConnection() {
    await BleClient.getServices(this.id);
  }

  async getPrimaryServices(): Promise<GattService[]> {
    return (await BleClient.getServices(this.id)).map(info => {
      const service: GattService = {
        uuid: info.uuid.toLowerCase(),
        getCharacteristics: async () => info.characteristics.map(characteristic => new IOSCharacteristic(service, this, characteristic)),
      };
      return service;
    });
  }

  async getPrimaryService(uuid: number | string) {
    const key = typeof uuid === 'number' ? standardUUID(uuid) : uuid.toLowerCase();
    const service = (await this.getPrimaryServices()).find(item => item.uuid === key);
    if (!service) throw new DOMException('Service unavailable.', 'NotFoundError');
    return service;
  }
}

export const iosBluetooth: GattTransport = {
  async requestDevice(options) {
    await prepareBluetooth();
    const device = await BleClient.requestDevice({ displayMode: 'list' });
    return new IOSDevice(device.deviceId, device.name, options.optionalServices?.map(id => typeof id === 'number' ? standardUUID(id) : id) ?? [], true);
  },
  savedDevice(bike, services) {
    if (!bike.id) throw new DOMException('Choose your bike again to save its iOS identifier.', 'NotFoundError');
    return new IOSDevice(bike.id, bike.name, services, false);
  },
};
