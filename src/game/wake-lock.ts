import { KeepAwake } from '@capacitor-community/keep-awake';
import { isIOSApp } from '../bike/ios-bluetooth';

export interface AwakeState { kind: 'off' | 'requesting' | 'active' | 'bluefy' | 'unavailable' | 'released'; message: string; }

export function awakeStatusLabel(enabled: boolean, state: AwakeState): string {
  if (!enabled) return 'AWAKE OFF';
  if (state.kind === 'bluefy') return 'BLUEFY REQUESTED';
  if (state.kind === 'active') return 'AWAKE ON';
  if (state.kind === 'off' || state.kind === 'requesting') return 'WAKE REQUEST';
  return 'SLEEP POSSIBLE';
}
type BluefyScreenControl = { setScreenDimEnabled?: (enabled: boolean) => void | Promise<void> };
/** Display lifecycle only. Does not select, connect to, read or write a BLE peripheral. */
export class ScreenAwakeController {
  private generation = 0;
  private browserPending = false;
  private bluefyPending = false;
  private lock?: WakeLockSentinel;
  private bluefy?: BluefyScreenControl;
  private bluefyRequested = false;
  constructor(private notify: (state: AwakeState) => void) {}

  private report() {
    if (this.lock) {
      this.notify({ kind: 'active', message: this.bluefyRequested
        ? 'Browser screen lock active. Bluefy dimming prevention also requested.'
        : 'Browser screen lock active. SkyCycle will retry if the system releases it.' });
    } else if (this.bluefyRequested) {
      this.notify({ kind: 'bluefy', message: 'Bluefy dimming prevention requested. No browser screen lock confirmed. SkyCycle will keep retrying.' });
    } else if (this.browserPending || this.bluefyPending) {
      this.notify({ kind: 'requesting', message: 'Requesting screen keep-awake for SkyCycle.' });
    } else {
      this.notify({ kind: 'unavailable', message: 'Keep-awake unavailable or denied. SkyCycle will retry while visible.' });
    }
  }

  async start() {
    if (document.visibilityState === 'hidden') {
      this.notify({ kind: 'off', message: 'Keep-awake waits until SkyCycle is visible.' });
      return;
    }
    const generation = this.generation;
    // A native request has no release event. Refresh it even with a live web lock.
    // Start both calls in the interaction handler, before awaiting either one.
    const host = navigator.bluetooth as unknown as BluefyScreenControl | undefined;
    if (this.lock?.released) this.lock = undefined;
    const browser = !this.lock && !this.browserPending && typeof navigator.wakeLock?.request === 'function';
    const native = !this.bluefyPending && typeof host?.setScreenDimEnabled === 'function';
    if (!browser && !native) {
      if (!this.lock && !this.browserPending && !this.bluefyPending) this.report();
      return;
    }
    if (browser) this.browserPending = true;
    if (native) this.bluefyPending = true;
    if (!this.lock && !this.bluefyRequested) this.report();
    await Promise.all([
      browser && this.acquireBrowser(generation),
      native && this.refreshBluefy(host!, generation)
    ]);
  }

  private async acquireBrowser(generation: number) {
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (generation !== this.generation || document.hidden) { await lock.release(); return; }
      if (lock.released) {
        this.notify({ kind: 'released', message: 'Browser released the screen lock immediately. Retrying.' });
        return;
      }
      this.lock = lock;
      lock.addEventListener('release', () => {
        if (this.lock !== lock) return;
        this.lock = undefined;
        this.notify({ kind: 'released', message: 'The system released the browser screen lock. Retrying.' });
      }, { once: true });
    } catch { /* The host request can still succeed. */ }
    finally {
      if (generation === this.generation) {
        this.browserPending = false;
        this.report();
      }
    }
  }

  private async refreshBluefy(host: BluefyScreenControl, generation: number) {
    this.bluefy = host;
    try {
      await host.setScreenDimEnabled!(false);
      if (generation === this.generation) this.bluefyRequested = true;
    } catch {
      if (generation === this.generation) this.bluefyRequested = false;
    } finally {
      if (generation === this.generation) {
        this.bluefyPending = false;
        this.report();
      }
    }
  }
  stop() {
    ++this.generation;
    this.browserPending = this.bluefyPending = this.bluefyRequested = false;
    const lock = this.lock; this.lock = undefined;
    if (lock) void lock.release().catch(() => {});
    const bluefy = this.bluefy; this.bluefy = undefined;
    if (bluefy?.setScreenDimEnabled) { try { void Promise.resolve(bluefy.setScreenDimEnabled(true)).catch(() => {}); } catch { /* Best-effort restoration. */ } }
    this.notify({ kind: 'off', message: 'Keep-awake is off while SkyCycle is hidden or disabled.' });
  }
}

/** Own one wake-lock lifecycle for the entire visible app. */
export function keepScreenAwake(notify: (state: AwakeState) => void): () => void {
  if (isIOSApp) {
    let disposed = false;
    notify({ kind: 'requesting', message: 'Requesting iOS screen keep-awake.' });
    void KeepAwake.keepAwake().then(() => {
      if (!disposed) notify({ kind: 'active', message: 'iOS screen keep-awake is active.' });
    }, () => {
      if (!disposed) notify({ kind: 'unavailable', message: 'iOS screen keep-awake was unavailable.' });
    });
    return () => {
      disposed = true;
      void KeepAwake.allowSleep().catch(() => undefined);
    };
  }
  let disposed = false, pageHidden = false;
  let recovery: ReturnType<typeof setTimeout> | undefined;
  const controller = new ScreenAwakeController(state => {
    if (disposed) return;
    notify(state);
    if (state.kind === 'active' || state.kind === 'released' || state.kind === 'off') clearTimeout(recovery);
    if (state.kind === 'released') recovery = setTimeout(request, 1000);
  });
  const request = () => { if (!disposed && !pageHidden && document.visibilityState !== 'hidden') void controller.start(); };
  const visibility = () => { if (document.visibilityState === 'hidden') controller.stop(); else request(); };
  const hide = () => { pageHidden = true; controller.stop(); };
  const show = () => { pageHidden = false; request(); };
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('click', request, true);
  document.addEventListener('fullscreenchange', request);
  window.addEventListener('focus', request);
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
    document.removeEventListener('click', request, true);
    document.removeEventListener('fullscreenchange', request);
    window.removeEventListener('focus', request);
    document.removeEventListener('keydown', request, true);
    window.removeEventListener('pageshow', show);
    window.removeEventListener('pagehide', hide);
    controller.stop();
  };
}
