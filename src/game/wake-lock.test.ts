import { afterEach, expect, it, vi } from 'vitest';
import { awakeStatusLabel, keepScreenAwake, ScreenAwakeController } from './wake-lock';
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function setup(navigator: object) { vi.stubGlobal('navigator', navigator); vi.stubGlobal('document', { visibilityState: 'visible' }); const notify = vi.fn(); return { controller: new ScreenAwakeController(notify), notify }; }
function sentinel() { return Object.assign(new EventTarget(), { release: vi.fn().mockResolvedValue(undefined) }); }
it('distinguishes an enabled preference from an active or unavailable wake lock', () => {
  const off = { kind: 'off', message: '' } as const;
  expect(awakeStatusLabel(true, off)).toBe('WAKE REQUEST');
  expect(awakeStatusLabel(false, off)).toBe('AWAKE OFF');
  expect(awakeStatusLabel(true, { kind: 'active', message: '' })).toBe('AWAKE ON');
  expect(awakeStatusLabel(true, { kind: 'released', message: '' })).toBe('SLEEP POSSIBLE');
});
it('acquires standard wake lock and releases it on disable/cleanup', async () => {
  const lock = sentinel(), request = vi.fn().mockResolvedValue(lock), { controller, notify } = setup({ wakeLock: { request } });
  await controller.start(); expect(request).toHaveBeenCalledWith('screen'); expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'active' }));
  controller.stop(); expect(lock.release).toHaveBeenCalledOnce();
});
it('releases a late acquisition after the ride has already stopped', async () => {
  const lock = sentinel(); let resolve!: (value: unknown) => void;
  const { controller, notify } = setup({ wakeLock: { request: () => new Promise(r => { resolve = r; }) } });
  const pending = controller.start(); controller.stop(); resolve(lock); await pending;
  expect(lock.release).toHaveBeenCalledOnce(); expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'off' }));
});
it('reports system release instead of claiming the screen will remain awake', async () => {
  const lock = sentinel(), { controller, notify } = setup({ wakeLock: { request: async () => lock } });
  await controller.start(); lock.dispatchEvent(new Event('release'));
  expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'released' }));
});
it('requests Bluefy dimming control and restores normal dimming on stop', async () => {
  const setScreenDimEnabled = vi.fn(), { controller, notify } = setup({ wakeLock: { request: vi.fn().mockResolvedValue(sentinel()) }, bluetooth: { setScreenDimEnabled } });
  await controller.start(); expect(setScreenDimEnabled).toHaveBeenCalledWith(false); expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'active' }));
  controller.stop(); expect(setScreenDimEnabled).toHaveBeenLastCalledWith(true);
});
it('keeps refreshing Bluefy past five minutes and replaces a released web lock near the finish', async () => {
  vi.useFakeTimers();
  const first = sentinel(), second = sentinel();
  const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
  const setScreenDimEnabled = vi.fn(), notify = vi.fn();
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { bluetooth: { setScreenDimEnabled }, wakeLock: { request } });
  const stop = keepScreenAwake(notify);
  await vi.advanceTimersByTimeAsync(0);
  doc.dispatchEvent(new Event('click'));
  expect(setScreenDimEnabled).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(290000);
  expect(setScreenDimEnabled).toHaveBeenCalledTimes(21);
  expect(request).toHaveBeenCalledOnce();
  first.dispatchEvent(new Event('release'));
  await vi.advanceTimersByTimeAsync(1000);
  expect(request).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(15000);
  expect(setScreenDimEnabled).toHaveBeenCalledTimes(23);
  expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({kind:'active'}));
  stop();
  expect(second.release).toHaveBeenCalledOnce();
  expect(setScreenDimEnabled).toHaveBeenLastCalledWith(true);
  await vi.advanceTimersByTimeAsync(15000);
  expect(setScreenDimEnabled).toHaveBeenCalledTimes(24);
});
it('does not claim a confirmed lock for a Bluefy-only request and retries a denied browser lock', async () => {
  const request = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValueOnce(sentinel());
  const {controller, notify} = setup({ bluetooth: {setScreenDimEnabled: vi.fn()}, wakeLock:{request} });
  await controller.start();
  expect(awakeStatusLabel(true,notify.mock.calls.at(-1)![0])).toBe('BLUEFY REQUESTED');
  await controller.start();
  expect(request).toHaveBeenCalledTimes(2);
  expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({kind:'active'}));
  controller.stop();
});
it('degrades gracefully when no keep-awake method exists and does nothing while hidden', async () => {
  const { controller, notify } = setup({}); await controller.start(); expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'unavailable' }));
  vi.stubGlobal('document', { visibilityState: 'hidden' }); await controller.start(); expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'off' }));
});
it('does not let a late Bluefy response re-enable dimming over a resumed ride', async () => {
  let resolveFirst!: () => void;
  const setScreenDimEnabled = vi.fn().mockImplementationOnce(() => new Promise<void>(r => { resolveFirst = r; }));
  const { controller: first } = setup({ bluetooth: { setScreenDimEnabled } });
  const pending = first.start(); first.stop();
  const next = new ScreenAwakeController(vi.fn()); await next.start(); resolveFirst(); await pending;
  expect(setScreenDimEnabled.mock.calls.map(call => call[0])).toEqual([false, true, false]); next.stop();
});

it('deduplicates requests while an acquisition is pending', async () => {
  const lock = sentinel(); let resolve!: (value: unknown) => void;
  const request = vi.fn(() => new Promise(r => { resolve = r; }));
  const { controller } = setup({ wakeLock: { request } });
  const pending = controller.start(); await controller.start();
  expect(request).toHaveBeenCalledOnce();
  resolve(lock); await pending; controller.stop();
});
it('acquires at app startup, retries after release, and restores after visibility changes', async () => {
  vi.useFakeTimers();
  const first = sentinel(), second = sentinel(), third = sentinel();
  const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second).mockResolvedValueOnce(third);
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', doc); vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { wakeLock: { request } });
  const notify = vi.fn(), stop = keepScreenAwake(notify);
  try {
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'active' }));
    first.dispatchEvent(new Event('release'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(request).toHaveBeenCalledTimes(2);
    doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange'));
    expect(second.release).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(15000);
    expect(request).toHaveBeenCalledTimes(2);
    doc.visibilityState = 'visible'; doc.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(3);
  } finally { stop(); }
  expect(third.release).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(15000);
  expect(request).toHaveBeenCalledTimes(3);
});

it('uses a browser lock when Bluefy rejects the dimming request', async () => {
  const request = vi.fn().mockResolvedValue(sentinel());
  const { controller } = setup({ bluetooth: { setScreenDimEnabled: vi.fn().mockRejectedValue(new Error()) }, wakeLock: { request } });
  await controller.start();
  expect(request).toHaveBeenCalledWith('screen');
  controller.stop();
});
