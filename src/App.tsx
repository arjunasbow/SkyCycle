import RideDiary from './diary/RideDiary';
import { BUILD_INFO } from './build-info';
import { lazy, Suspense, useEffect, useState } from 'react';
import { BluetoothBike } from './bike/bluetooth';
import { isIOSApp, iosBluetooth } from './bike/ios-bluetooth';
import { SimulatedBike } from './bike/simulated';
import { shortUUID } from './bike/parsers';
import type { BikeDataAdapter, BikeState } from './bike/types';
import { awakeStatusLabel, keepScreenAwake, type AwakeState } from './game/wake-lock';
const Game = lazy(() => import('./game/Game'));
const ble = new BluetoothBike(isIOSApp ? iosBluetooth : undefined), simulated = new SimulatedBike();
const autoReconnectKey = 'skycycle.ios-auto-reconnect';
function shouldReconnect() {
  try { return isIOSApp && Boolean(ble.getSavedBike()?.id) && localStorage.getItem(autoReconnectKey) !== 'off'; }
  catch { return false; }
}
function setAutoReconnect(enabled: boolean) {
  if (isIOSApp) {
    try { localStorage.setItem(autoReconnectKey, enabled ? 'on' : 'off'); } catch { /* Optional preference. */ }
  }
}
const time = (ms: number) => `${(ms / 1000).toFixed(2)}s`;
export default function App() {
  const [keepAwake, setKeepAwake] = useState(() => { try { return localStorage.getItem('skycycle.keepAwake') !== 'off'; } catch { return true; } });
  const [awake, setAwake] = useState<AwakeState>({ kind: 'off', message: 'Keep-awake is starting.' });
  useEffect(() => {
    try { localStorage.setItem('skycycle.keepAwake', keepAwake ? 'on' : 'off'); } catch { /* Optional preference. */ }
    if (!keepAwake) { setAwake({ kind: 'off', message: 'Keep-awake is disabled.' }); return; }
    return keepScreenAwake(setAwake);
  }, [keepAwake]);
  const [tab, setTab] = useState<'diagnostics' | 'flight'>('diagnostics');
  const [adapter, setAdapter] = useState<BikeDataAdapter>(simulated);
  const [state, setState] = useState<BikeState>(simulated.getState());
  const [diagnostics, setDiagnostics] = useState({ entries: [...ble.entries], characteristics: [...ble.characteristics] });
  const [rpm, setRPM] = useState(80), [watts, setWatts] = useState(45);
  const [extra, setExtra] = useState(''), [inputError, setInputError] = useState('');
  const [raw, setRaw] = useState(false), [paused, setPaused] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const resume = () => ble.resumeConnection();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', resume);
    if (isIOSApp) window.addEventListener('focus', resume);
    return () => {
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', resume);
      if (isIOSApp) window.removeEventListener('focus', resume);
    };
  }, []);
  useEffect(() => adapter.subscribe(setState), [adapter]);
  useEffect(() => {
    if (shouldReconnect()) {
      setAdapter(ble);
      void ble.connect([], false, true);
    } else {
      simulated.connect();
    }
    return () => { simulated.disconnect(); ble.disconnect(); };
  }, []);
  useEffect(() => { const timer = setInterval(() => { if (!paused) setDiagnostics({ entries: [...ble.entries], characteristics: ble.characteristics.map(c => ({ ...c })) }); }, 500); return () => clearInterval(timer); }, [paused]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const disconnect = () => { setAutoReconnect(false); adapter.disconnect(); };
  const forget = () => {
    if (isIOSApp) disconnect();
    ble.forgetSavedBike();
    setNow(Date.now());
  };
  const simulate = () => { setAutoReconnect(false); ble.disconnect(); setAdapter(simulated); simulated.connect(); };
  const connect = (pickerOnly = false, reconnectSaved = false) => {
    const ids = extra.split(/[\s,]+/).filter(Boolean);
    if (!reconnectSaved && ids.some(id => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) { setInputError('Enter full 128-bit service UUIDs, separated by commas.'); return; }
    if (!pickerOnly) setAutoReconnect(true);
    setInputError(''); simulated.disconnect(); setAdapter(ble); void ble.connect(ids, pickerOnly, reconnectSaved);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([ble.exportLog()], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'skycycle-diagnostics.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const savedBike = ble.getSavedBike();
  const sample = state.sample;
  const fresh = (at: number | undefined) => now - (at ?? sample.timestamp) < 3000 && ['connected', 'simulated'].includes(state.status);
  const value = (v: number | undefined, at?: number) => v !== undefined && fresh(at) ? Math.round(v) : '—';
  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#"><img className="brand-mark" src="./skycycle.svg" alt=""/> SkyCycle<span className="lab">FLIGHT LAB</span></a><span className="edition">PEDAL POWERED. POSSIBILITY DRIVEN.</span><span className="version" title={`${BUILD_INFO.commit} | ${BUILD_INFO.builtAt}`}>{BUILD_INFO.label} <i/></span></header>
    <main className={tab === 'flight' ? 'flight-page' : undefined}>
      {tab === 'diagnostics' && <div className="page-heading"><div><div className="eyebrow">A LITTLE EFFORT. A WHOLE NEW PERSPECTIVE.</div><h1>Your next ride is up.</h1><p>Connect your bike. Find your rhythm. Take to the skies.</p></div><span className="phase-tag">HARDWARE COMPATIBILITY UNVERIFIED</span></div>}
      <nav className="tabs" aria-label="Workspace"><button className={tab === 'diagnostics' ? 'selected' : ''} onClick={() => setTab('diagnostics')}><span>Bike diagnostics</span></button><button className={tab === 'flight' ? 'selected' : ''} onClick={() => setTab('flight')}><span>Flight simulator</span></button>{tab === 'diagnostics' && <span className="tab-note">READ-ONLY BLUETOOTH · NO RESISTANCE CONTROL</span>}</nav>
      {tab === 'diagnostics' && <div className="keep-awake-setting">
        <label><input type="checkbox" checked={keepAwake} onChange={e => setKeepAwake(e.target.checked)}/> Keep screen awake throughout SkyCycle</label>
        <p className="muted" role="status">{awakeStatusLabel(keepAwake, awake)} · {awake.message}</p>
      </div>}
      <div className="app-diary"><RideDiary/></div>
      {tab === 'flight' ? <Suspense fallback={<div className="panel">Preparing the valley…</div>}><Game adapter={adapter} state={state} simulate={simulate} chooseBike={() => connect()} keepAwake={keepAwake} setKeepAwake={setKeepAwake} awake={awake}/></Suspense> : <>
        <section className="diagnostic-layout">
          <div className="panel connection-panel"><div className="panel-heading"><span className="eyebrow">THE CONNECTION</span><span className={`status ${state.status}`}><i/>{state.status}</span></div><h2>Meet your engine.</h2><p className="muted">Explore the data behind your ride before your first flight.</p>
            <div className="device-art" aria-hidden="true"><div className="signal signal-one"/><div className="signal signal-two"/><svg viewBox="0 0 300 140"><g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><circle cx="72" cy="97" r="31"/><circle cx="226" cy="97" r="31"/><path d="M72 97l43-66 45 66H72l32-51h83l39 51M160 97l32-75h20M103 29h29M192 22l-6-10h-13"/><circle cx="160" cy="97" r="8"/><path d="M160 97l12 12h12"/></g></svg><span>YOUR BIKE. NEW POSSIBILITIES.</span></div>
            <button className="primary full" onClick={() => connect()} disabled={state.status === 'connecting'}>{state.status === 'connecting' ? 'Discovering bike…' : '＋ Connect Bluetooth bike'}<span>↗</span></button>
            <div className="saved-bike">{savedBike ? <><strong>Saved bike: {savedBike.name || 'Previously connected bike'}</strong><div><button className="text-button" disabled={state.status === 'connecting'} onClick={() => connect(false, true)}>{isIOSApp ? 'Reconnect saved bike' : 'Try saved-bike reconnect'}</button><button className="text-button" onClick={forget}>Forget saved bike</button></div><small>{isIOSApp ? 'SkyCycle looks for this bike when it opens and retries after a drop. Disconnect or switch to simulation to pause reconnecting.' : 'The main button opens a fresh bike picker. Saved-bike reconnection is optional and depends on browser support.'}</small></> : <small>Your next successful bike connection will be remembered here.</small>}</div><div className="button-row"><button className="secondary" onClick={simulate}>Use simulated bike</button><button className="text-button" onClick={disconnect}>Disconnect</button></div>
            {(state.error || inputError || state.dataWarning) && <div role="alert" className="error">{inputError || state.error || state.dataWarning}{state.errorDetail && <><small>{isIOSApp ? 'iOS detail' : 'Browser detail'} (local only; excluded from JSON export)</small><code>{state.errorDetail}</code></>}</div>}
            {state.notice && <div role="status" className="connection-notice">{state.notice}</div>}
            {state.telemetryStale && <div role="status" className="connection-notice">Bike telemetry is quiet. If you’re pedalling, try connecting again.</div>}
            <details className="advanced"><summary>Connection troubleshooting &amp; service discovery</summary><p><strong>BLE diagnostics v2</strong><br/>{isIOSApp ? 'Transport: iOS Core Bluetooth' : <>HTTPS secure context: {window.isSecureContext ? 'yes' : 'no'}<br/>Device picker API: {typeof navigator.bluetooth?.requestDevice === 'function' ? 'available' : 'unavailable'}</>}</p><p>If no device picker appears, try this selection-only test. It requests no optional services and never opens GATT. This isolates device selection from bike profiles; it cannot read workout data.</p><button className="secondary" disabled={state.status === 'connecting'} onClick={() => connect(true)}>Test device picker only</button><p>Only accessible, authorized services can be discovered. Add known vendor service UUIDs before connecting. No proprietary protocol is assumed.</p><label>Additional service UUIDs<input value={extra} onChange={e => setExtra(e.target.value)} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"/></label><label>FTMS resistance field layout<select value={ble.resistanceFormat} disabled={state.status === 'connecting'} onChange={e => ble.setResistanceFormat(e.target.value as 'auto' | 'gss2026' | 'legacy-ftms')}><option value="auto">Auto - exact standard packet length</option><option value="gss2026">GATT supplement - 1-byte resistance</option><option value="legacy-ftms">Legacy FTMS - 2-byte resistance</option></select></label><p>Auto accepts only exact flag-defined packet lengths for the two published layouts. Unknown or mismatched packets are rejected. You can change this while connected; it also updates the saved bike preference. Never changes bike resistance.</p></details>
          </div>
          <div className="telemetry"><div className="telemetry-title"><div><div className="eyebrow">LIVE TELEMETRY</div><h2>The rhythm of your ride.</h2></div><span className="live-label"><i/>{state.status === 'simulated' ? 'SIMULATED DATA' : fresh(sample.timestamp) ? 'RECEIVING' : 'AWAITING DATA'}</span></div>
            <div className="metrics"><Metric label="CADENCE" value={value(sample.cadence, sample.cadenceAt)} unit="RPM" type="cadence"/><Metric label="POWER OUTPUT" value={value(sample.watts, sample.wattsAt)} unit="WATTS" type="power"/><Metric label="REPORTED SPEED" value={value(sample.speedKph)} unit="KM/H" type="speed"/></div>
            <div className="panel simulator-panel"><div className="panel-heading"><div><div className="eyebrow">VIRTUAL TRAINER</div><h3>Set your own pace.</h3></div><span className="pill">{adapter === simulated ? 'SIMULATION ACTIVE' : 'SIMULATION READY'}</span></div><p className="muted">These sliders only simulate bike readings. To change your ride target, open Flight simulator and choose Settings, then Comfortable power.</p><div className="sliders"><label><span>Pedalling cadence <strong>{rpm} <small>RPM</small></strong></span><input aria-label="Simulated cadence" type="range" min="0" max="130" value={rpm} onChange={e => { const n = +e.target.value; setRPM(n); simulated.set(n, watts); }}/><span className="range-label"><span>REST</span><span>130 RPM</span></span></label><label><span>Simulated power <strong>{watts} <small>W</small></strong></span><input aria-label="Simulated watts" type="range" min="0" max="300" value={watts} onChange={e => { const n = +e.target.value; setWatts(n); simulated.set(rpm, n); }}/><span className="range-label"><span>0 W</span><span>300 W</span></span></label></div></div>
            <div className="safety-note"><span>ⓘ</span><p><strong>Built to observe, never to control.</strong> SkyCycle reads bike data only. It never writes to device characteristics or changes resistance.</p></div>
          </div>
        </section>
        <section className="panel data-panel"><div className="panel-heading"><div><div className="eyebrow">UNDER THE HOOD</div><h2>Bluetooth explorer</h2></div><button className="secondary" onClick={download}>↓ Export JSON log</button></div><p className="muted">FTMS · Cycling Power · Speed & Cadence · Heart Rate · Battery. Availability depends on your bike and {isIOSApp ? 'iOS' : 'browser'} permissions.</p>
          <div className="explorer-grid"><div><h3>Accessible characteristics <span className="count">{diagnostics.characteristics.length}</span></h3>{!diagnostics.characteristics.length ? <div className="empty-state"><span>⌁</span><p>Connect a Bluetooth bike to explore its services.</p><small>Simulation uses the shared adapter, without GATT services.</small></div> : <div className="characteristic-list">{diagnostics.characteristics.map(c => <div className="characteristic" key={c.key}><div><strong>{shortUUID(c.uuid)}</strong><small>Service {shortUUID(c.service)} · {c.standard ? 'Standard measurement' : 'Unknown format'}</small></div><div>{c.read && <button onClick={() => void ble.readCharacteristic(c.key)}>Read</button>}{(c.notify || c.indicate) && <button disabled={c.subscribed} onClick={() => void ble.subscribeCharacteristic(c.key)}>{c.subscribed ? 'Listening' : 'Listen'}</button>}</div></div>)}</div>}</div>
          <div><div className="log-heading"><h3>Event stream</h3><button className="text-button" onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Freeze view'}</button><button className="text-button" onClick={() => ble.clearLog()}>Clear</button></div><label className="raw-toggle"><input type="checkbox" checked={raw} onChange={e => setRaw(e.target.checked)}/> Show raw bytes locally (may contain private vendor data)</label><div className="event-log" role="log" aria-label="Bluetooth diagnostic events">{diagnostics.entries.length ? diagnostics.entries.slice(-35).reverse().map((e, i) => <div key={`${e.elapsedMs}-${i}`} className={`log-entry ${e.kind.includes('error') ? 'log-error' : ''}`}><time>+{time(e.elapsedMs)}</time><b>{e.kind}</b>{e.characteristic && <code>{shortUUID(e.characteristic)}</code>}{e.service && <small>service {shortUUID(e.service)}</small>}<span>{e.message}</span>{e.browserDetail && <code className="browser-detail">Browser detail (local only): {e.browserDetail}</code>}{e.values && <code>{JSON.stringify(e.values)}</code>}{raw && e.hex && <code className="hex">{e.hex}</code>}</div>) : <p className="log-placeholder">Waiting for a Bluetooth connection…<br/><span>Timestamped notifications will appear here.</span></p>}</div></div></div>
          <p className="privacy-note">The saved-bike name and identifier stay on this device until you forget them. Logs stay in memory (800 events max). Exports contain relative timestamps and interpreted cycling measurements; device names, identifiers, heart rate and raw payloads are excluded. Unknown bytes are local-only. Review before sharing.</p>
        </section>
        <div className="bottom-cards"><div><span>01 / CONNECT</span><h3>Made for your setup.</h3><p>{isIOSApp ? 'Wake your bike, then use Connect Bluetooth bike to select it once. Allow Bluetooth access when iOS asks.' : 'Open the HTTPS site in Bluefy on iPhone. Pair your bike, then mirror your display by cable.'}</p></div><div><span>02 / VERIFY</span><h3>Evidence before assumptions.</h3><p>Yesoul GM1 Plus compatibility is unverified. Service discovery and measurement logs are the first step.</p></div><button onClick={() => setTab('flight')}><span>03 / EXPLORE</span><h3>The valley is calling. ↗</h3><p>Launch the flight simulation. Bluetooth is optional; a sense of adventure isn’t.</p></button></div>
      </>}
    </main><footer><span><img className="brand-mark" src="./skycycle.svg" alt=""/> SkyCycle</span><p>AN ORIGINAL PEDAL-POWERED FLIGHT EXPERIMENT</p><span>Built for the joy of the ride.</span></footer>
  </div>;
}
function Metric({ label, value, unit, type }: { label: string; value: string | number; unit: string; type: string }) { return <div className={`metric ${type}`}><span className="eyebrow">{label}</span><div><strong>{value}</strong><span>{unit}</span></div><svg viewBox="0 0 200 25" preserveAspectRatio="none" aria-hidden="true"><path d={type === 'power' ? 'M0 23L20 21L30 12L43 17L55 5L70 12L90 9L110 15L130 4L150 11L175 6L200 7' : 'M0 22Q25 25 40 16T75 15T110 10T145 9T180 6L200 5'} fill="none" stroke="currentColor" strokeWidth="2"/></svg><small>{type === 'speed' ? 'Available with compatible measurements' : 'Live values · stale after 3 seconds'}</small></div>; }
