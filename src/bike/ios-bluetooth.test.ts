import { afterEach, expect, it, vi } from 'vitest';
import { BleClient } from '@capacitor-community/bluetooth-le';
import { BluetoothBike } from './bluetooth';
import { iosBluetooth } from './ios-bluetooth';

vi.mock('@capacitor-community/bluetooth-le', () => ({
  BleClient: {
    initialize: vi.fn(),
    isEnabled: vi.fn(),
    requestDevice: vi.fn(),
    getDevices: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    getServices: vi.fn(),
    startNotifications: vi.fn(),
  },
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('restores a saved iOS bike without a picker and keeps trying until stopped', async () => {
  vi.useFakeTimers();
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  const device = { deviceId: '4D76A74C-24A2-416C-9C61-EF51105626B1', name: 'Indoor bike' };
  const service = '00001826-0000-1000-8000-00805f9b34fb';
  const characteristic = '00002ad2-0000-1000-8000-00805f9b34fb';
  const connection = vi.mocked(BleClient.connect);
  const notifications = vi.mocked(BleClient.startNotifications);
  vi.mocked(BleClient.initialize).mockResolvedValue(undefined);
  vi.mocked(BleClient.isEnabled).mockResolvedValue(true);
  vi.mocked(BleClient.disconnect).mockResolvedValue(undefined);
  vi.mocked(BleClient.requestDevice).mockResolvedValue(device);
  vi.mocked(BleClient.getDevices).mockResolvedValue([device]);
  vi.mocked(BleClient.getServices).mockResolvedValue([{
    uuid: service,
    characteristics: [{
      uuid: characteristic,
      properties: { broadcast: false, read: false, writeWithoutResponse: false, write: false, notify: true, indicate: false, authenticatedSignedWrites: false, extendedProperties: false },
      descriptors: [],
    }],
  }]);

  const firstLaunch = new BluetoothBike(iosBluetooth);
  await firstLaunch.connect();
  expect(firstLaunch.getSavedBike()?.id).toBe(device.deviceId);
  firstLaunch.disconnect();

  const reopened = new BluetoothBike(iosBluetooth);
  vi.mocked(BleClient.isEnabled).mockResolvedValue(false);
  await reopened.connect([], false, true);
  expect(reopened.getState().status).toBe('reconnecting');
  await vi.advanceTimersByTimeAsync(120_000);
  expect(connection).toHaveBeenCalledTimes(1);
  expect(reopened.getState().status).toBe('reconnecting');
  vi.mocked(BleClient.isEnabled).mockResolvedValue(true);
  reopened.resumeConnection();
  await vi.advanceTimersByTimeAsync(0);
  expect(BleClient.requestDevice).toHaveBeenCalledTimes(1);
  expect(BleClient.getDevices).toHaveBeenCalledWith([device.deviceId]);
  expect(connection).toHaveBeenCalledTimes(2);
  const packet = new DataView(Uint8Array.from([0x44, 0, 0, 0, 130, 0, 85, 0]).buffer);
  notifications.mock.lastCall?.[3](packet);
  expect(reopened.getState()).toMatchObject({ status: 'connected', sample: { cadence: 65, watts: 85 } });

  connection.mock.lastCall?.[1]?.(device.deviceId);
  expect(reopened.getState()).toMatchObject({ status: 'reconnecting', sample: { cadence: 0, watts: 0 } });
  await vi.advanceTimersByTimeAsync(15_000);
  expect(connection).toHaveBeenCalledTimes(3);
  notifications.mock.lastCall?.[3](packet);
  expect(reopened.getState()).toMatchObject({ status: 'connected', sample: { cadence: 65, watts: 85 } });
  connection.mock.lastCall?.[1]?.(device.deviceId);
  reopened.disconnect();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(connection).toHaveBeenCalledTimes(3);
  expect(reopened.getState().status).toBe('disconnected');
});
