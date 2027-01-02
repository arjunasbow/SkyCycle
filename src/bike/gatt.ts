import type { SavedBike } from './remembered';

export interface GattCharacteristic extends EventTarget {
  readonly uuid: string;
  readonly service: { readonly uuid: string };
  readonly properties: Pick<BluetoothCharacteristicProperties, 'read' | 'notify' | 'indicate'>;
  readonly value?: DataView | null;
  readValue(): Promise<DataView>;
  startNotifications(): Promise<unknown>;
}

export interface GattService {
  readonly uuid: string;
  getCharacteristics(): Promise<GattCharacteristic[]>;
}

export interface GattServer {
  readonly connected: boolean;
  connect(): Promise<GattServer>;
  disconnect(): void;
  verifyConnection?(): Promise<void>;
  getPrimaryServices(): Promise<GattService[]>;
  getPrimaryService(uuid: number | string): Promise<GattService>;
}

export interface GattDevice extends EventTarget {
  readonly id: string;
  readonly name?: string | null;
  readonly gatt?: GattServer;
}

export interface GattTransport {
  requestDevice(options: RequestDeviceOptions): Promise<GattDevice>;
  getDevices?(): Promise<GattDevice[]>;
  savedDevice?(bike: SavedBike, services: string[]): GattDevice;
}

export function standardUUID(id: number): string {
  return `0000${id.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`;
}
