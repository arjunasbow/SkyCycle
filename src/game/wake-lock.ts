export interface AwakeState { kind: 'off' | 'requesting' | 'active' | 'unavailable' | 'released'; message: string; }

export function awakeStatusLabel(enabled: boolean, state: AwakeState): string {
  if (!enabled) return 'AWAKE OFF';
  if (state.kind === 'active') return 'AWAKE ON';
  if (state.kind === 'off' || state.kind === 'requesting') return 'WAKE REQUEST';
  return 'SLEEP POSSIBLE';
}
type BluefyScreenControl = { setScreenDimEnabled?: (enabled: boolean) => void | Promise<void> };
/** Display lifecycle only. Does not select, connect to, read or write a BLE peripheral. */
export class ScreenAwakeController {
  private generation = 0;
  private pending = false;
  private lock?: WakeLockSentinel;
  private bluefy?: BluefyScreenControl;
  constructor(private notify: (state: AwakeState) => void) {}
  async start() {
    if (this.pending || this.lock || this.bluefy) return;
    const generation = ++this.generation;
    if (document.visibilityState === 'hidden') { this.notify({ kind: 'off', message: 'Keep-awake waits until SkyCycle is visible.' }); return; }
    this.pending = true;
    try {
    this.notify({ kind: 'requesting', message: 'Requesting screen keep-awake for SkyCycle.' });
    // Use the host's own idle control even when WebKit exposes a wake lock.
    const bluefy = navigator.bluetooth as unknown as BluefyScreenControl | undefined;
    if (typeof bluefy?.setScreenDimEnabled === 'function') {
      try {
        this.bluefy = bluefy;
        await bluefy.setScreenDimEnabled(false);
        // stop() already restored dimming. Do not override a newer app request.
        if (generation !== this.generation) return;
        this.notify({ kind: 'active', message: 'Keep-awake requested through Bluefy screen-dimming control; confirm on your iPhone.' }); return;
      } catch { if (generation === this.generation) this.bluefy = undefined; }
    }
    if (generation !== this.generation || document.hidden) return;
    if (typeof navigator.wakeLock?.request === 'function') {
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (generation !== this.generation || document.hidden) { await lock.release(); return; }
        if (lock.released) { this.notify({ kind: 'released', message: 'Screen wake lock already released. Retrying while visible.' }); return; }
        this.lock = lock;
        lock.addEventListener('release', () => {
          if (this.lock === lock) { this.lock = undefined; this.notify({ kind: 'released', message: 'The system released screen keep-awake. SkyCycle will retry while visible.' }); }
        }, { once: true });
        this.notify({ kind: 'active', message: 'Screen wake lock acquired. The system can still release it.' }); return;
      } catch { /* Report failure below and retry while visible. */ }
    }
    if (generation !== this.generation || document.hidden) return;
    if (generation === this.generation) this.notify({ kind: 'unavailable', message: 'Keep-awake unavailable or denied. SkyCycle will retry; you can also adjust Bluefy screen dimming or iPhone Auto-Lock manually.' });
    } finally { if (generation === this.generation) this.pending = false; }
  }
  stop() {
    ++this.generation;
    this.pending = false;
    const lock = this.lock; this.lock = undefined;
    if (lock) void lock.release().catch(() => {});
    const bluefy = this.bluefy; this.bluefy = undefined;
    if (bluefy?.setScreenDimEnabled) { try { void Promise.resolve(bluefy.setScreenDimEnabled(true)).catch(() => {}); } catch { /* Best-effort restoration. */ } }
    this.notify({ kind: 'off', message: 'Keep-awake is off while SkyCycle is hidden or disabled.' });
  }
}

/** Own one wake-lock lifecycle for the entire visible app. */
export function keepScreenAwake(notify: (state: AwakeState) => void): () => void {
  let disposed = false, pageHidden = false;
  let recovery: ReturnType<typeof setTimeout> | undefined;
  const controller = new ScreenAwakeController(state => {
    if (disposed) return;
    notify(state);
    clearTimeout(recovery);
    if (state.kind === 'released') recovery = setTimeout(request, 1000);
  });
  const request = () => { if (!disposed && !pageHidden && document.visibilityState !== 'hidden') void controller.start(); };
  const visibility = () => { if (document.visibilityState === 'hidden') controller.stop(); else request(); };
  const hide = () => { pageHidden = true; controller.stop(); };
  const show = () => { pageHidden = false; request(); };
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('pointerdown', request, true);
  document.addEventListener('keydown', request, true);
  window.addEventListener('pageshow', show);
  window.addEventListener('pagehide', hide);
  const retry = setInterval(request, 15000);
  request();
  return () => {
    disposed = true;
    clearInterval(retry);
    clearTimeout(recovery);
    document.removeEventListener('visibilitychange', visibility);
    document.removeEventListener('pointerdown', request, true);
    document.removeEventListener('keydown', request, true);
    window.removeEventListener('pageshow', show);
    window.removeEventListener('pagehide', hide);
    controller.stop();
  };
}
