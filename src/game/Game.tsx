import { BEACON_COUNT, stepOrbit, orbitPose, travelTime, HOME_TARGETS, homecoming, locationAt, spaceHold } from './orbit/journey';
import { palaceView } from './palace/camera';
import { PaceChallenge, CHECKPOINT_COUNT } from './pace-challenge';
import { ASCENT_TIME, EgyptChallenge, GATE_TIME, routeSeconds, type EgyptResult } from './egypt-challenge';
import { BUILD_INFO } from '../build-info';
import { RideFrames } from './egypt-diagnostics';
import { EGYPT_SPEED, HORIZON_END, receivesLife, egyptView, egyptChapter, egyptFov } from './egypt-view';
import { DAWN_BONUS, LOTUS_PASS, stepLotusRide, JOURNEY_LENGTH, CHAPTERS, PALACE_CHAPTERS, type Scenery, chapterAt, distanceAt, initialFlow, stepFlow, stepTunnel, tunnelHint } from './kaleidoscope';
import { RideRecorder } from '../diary/rides';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { BikeDataAdapter, BikeState } from '../bike/types';
import { clamp, collectTargets, courseEffortHint, DEFAULT_RIDE_SECONDS, DEFAULT_CALIBRATION, FlightInputAdapter, initialFlight, timedRideFinished, type Calibration, type FlightControls } from './flight';
import { createWorld, type Environment, type Quality } from './world';
import './game.css';
import { createGraphics } from './graphics';
import { graphicsDisposer } from './graphics-lifecycle';
import { cyclingCadence } from './tunnel-rider';
import { enterFlightFullscreen } from './display';
import { initialRace, stepRoadRide, type RoadRide, racePosition, raceGuidance, metresToLeaderFinish, type RaceDifficulty } from './race';
import { initialValleyCompanion, stepValleyCompanion } from './valley-companion';
import type { AwakeState } from './wake-lock';
type PassNotice = { sequence: number; text: string };
type PlayStatus = 'ready' | 'running' | 'paused' | 'finished';
type Mode = 'scenic' | 'arcade';
interface Stats { lap?: number; finishTime?: number; finishMetres?: number; finishShot?: boolean; winner?: string; remaining?: number; gliding?: boolean; targets?: number; cleared?: number; place?: string; average?: number; columns?: number; result?: EgyptResult; flow?: number; multiplier?: number; inside?: boolean; rivals?: { name: string; gap: number }[]; position?: number; distance?: number; speed: number; altitude: number; score: number; elapsed: number; effortHint: number; target: string; direction: string; }
const WORLD_NAMES: Record<Environment, string> = { valley: 'Valley', space: 'Starlight Reach', road: 'Road', kaleidoscope: 'Kaleidoscope', egypt: 'Ancient Egypt' };
const COMFORTABLE_POWER_KEY = 'skycycle.referenceWatts';
const COMFORTABLE_POWER_MIN = 30;
const COMFORTABLE_POWER_MAX = 200;
const COMFORTABLE_POWER_STEP = 1;
const clock = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
export default function Game({ adapter, state, simulate, chooseBike, keepAwake, setKeepAwake, awake }: { adapter: BikeDataAdapter; state: BikeState; simulate: () => void; chooseBike: () => void; keepAwake: boolean; setKeepAwake: (enabled: boolean) => void; awake: AwakeState }) {
  const workspace = useRef<HTMLElement>(null);
  const journal = useRef<RideRecorder | null>(null);
  if (!journal.current) journal.current = new RideRecorder();
  useEffect(() => {
    const save = () => journal.current?.checkpoint();
    const hidden = () => { if (document.hidden) save(); };
    window.addEventListener('pagehide', save); document.addEventListener('visibilitychange', hidden);
    return () => { window.removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', hidden); journal.current?.reset(); };
  }, []);
  const bikeStateRef = useRef(state); bikeStateRef.current = state;
  const [immersive, setImmersive] = useState(false);
  const fullscreenRequested = useRef(false);
  const nativeFullscreen = useRef(false);
  const host = useRef<HTMLDivElement>(null), engine = useRef<{ reset: () => void } | null>(null);
  const controls = useRef<FlightControls>({ steer: 0, pitch: 0 }), keys = useRef(new Set<string>());
  const [status, setStatus] = useState<PlayStatus>('ready'), statusRef = useRef<PlayStatus>('ready');
  const [epilogue, setEpilogue] = useState(false);
  const [egyptQuality, setEgyptQuality] = useState<Quality>(() => {
    try {
      const q = localStorage.getItem('skycycle.egyptQuality');
      if (q === 'low' || q === 'medium' || q === 'high') return q;
    } catch { /* Optional preference. */ }
    return window.matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  });
  const [valleyQuality, setValleyQuality] = useState<Quality>(() => {
    try {
      const q = localStorage.getItem('skycycle.valleyQuality');
      if (q === 'low' || q === 'medium' || q === 'high') return q;
    } catch { /* Optional preference. */ }
    return window.matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  });
  const [spaceQuality, setSpaceQuality] = useState<Quality>(() => {
    try {
      const q = localStorage.getItem('skycycle.spaceQuality');
      if (q === 'low' || q === 'medium' || q === 'high') return q;
    } catch { /* Optional preference. */ }
    return window.matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  });
  const [palaceQuality, setPalaceQuality] = useState<Quality>(() => {
    try {
      const q = localStorage.getItem('skycycle.palaceQuality');
      if (q === 'low' || q === 'medium' || q === 'high') return q;
    } catch { /* Optional preference. */ }
    return window.matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  });
  const [scenery, setScenery] = useState<Scenery>(() => {
    try { return localStorage.getItem('skycycle.scenery') === 'palace' ? 'palace' : 'tunnels'; }
    catch { return 'tunnels'; }
  });
  const chapters = scenery === 'palace' ? PALACE_CHAPTERS : CHAPTERS;
  const [diagnostics, setDiagnostics] = useState(false);
  const frames = useRef<RideFrames | null>(null);
  const [challenge, setChallenge] = useState(true);
  const [mode, setMode] = useState<Mode>('arcade'), modeRef = useRef<Mode>('arcade');
  const [hitFeedback, setHitFeedback] = useState<{ sequence: number; points: number; checkpoint?: { index: number; percent: number }; kind: 'ring' | 'balloon' | 'column' | 'marker' | 'stars' }>();
  const [playRequested, setPlayRequested] = useState(false);
  const [graphicsReady, setGraphicsReady] = useState(false);
  const [graphicsAttempt, setGraphicsAttempt] = useState(0);
  const [graphicsNotice, setGraphicsNotice] = useState(''), [gpuFailed, setGpuFailed] = useState(false);

  const [environment, setEnvironment] = useState<Environment>(() => { try { const saved = localStorage.getItem('skycycle.environment'); return saved === 'space' || saved === 'road' || saved === 'egypt' || saved === 'kaleidoscope' ? saved : 'valley'; } catch { return 'valley'; } });
  const [dynamicCamera, setDynamicCamera] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const dynamicCameraRef = useRef(dynamicCamera);
  useEffect(() => { dynamicCameraRef.current = dynamicCamera; }, [dynamicCamera]);
  const [passNotice, setPassNotice] = useState<PassNotice>();
  const [difficulty, setDifficulty] = useState<RaceDifficulty>('moderate');
  const [laps, setLaps] = useState(1);
  const roadSeconds = laps * DEFAULT_RIDE_SECONDS;
  const difficultyRef = useRef(difficulty);
  useEffect(() => { difficultyRef.current = difficulty; }, [difficulty]);
  const isEgypt = environment === 'egypt', isRoad = environment === 'road', isTunnel = environment === 'kaleidoscope';
  const isSpace = environment === 'space';
  const isSky = environment === 'valley', isAmber = isSky || isRoad;
  const beaconRide = isSpace && mode === 'arcade';
  const lotusRide = isTunnel && mode === 'arcade';
  const [reducedEffects, setReducedEffects] = useState(() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('skycycle.reducedEffects') === 'on'; } catch { return false; } });
  const reducedEffectsRef = useRef(reducedEffects);
  useEffect(() => { reducedEffectsRef.current = reducedEffects; try { localStorage.setItem('skycycle.reducedEffects', reducedEffects ? 'on' : 'off'); } catch { /* Optional preference. */ } }, [reducedEffects]);
  const changeEnvironment = (next: Environment) => { changeStatus('ready'); setHitFeedback(undefined); setEnvironment(next); try { localStorage.setItem('skycycle.environment', next); } catch { /* Optional preference. */ } };
  const [assisted, setAssisted] = useState(() => { try { return localStorage.getItem('skycycle.steering') !== 'manual'; } catch { return true; } });
  const assistedRef = useRef(assisted);
  useEffect(() => { assistedRef.current = assisted; controls.current.steer = 0; try { localStorage.setItem('skycycle.steering', assisted ? 'assisted' : 'manual'); } catch { /* Optional preference. */ } }, [assisted]);
  const [powerNotice, setPowerNotice] = useState('');
  const [calibration, setCalibration] = useState<Calibration>(() => {
    try {
      const watts = Number(localStorage.getItem(COMFORTABLE_POWER_KEY));
      if (watts >= COMFORTABLE_POWER_MIN && watts <= COMFORTABLE_POWER_MAX && Number.isInteger(watts)) {
        return { ...DEFAULT_CALIBRATION, referenceWatts: watts };
      }
    } catch { /* Optional preference. */ }
    return DEFAULT_CALIBRATION;
  }), calibrationRef = useRef(calibration);
  const setPower = (referenceWatts: number) => {
    if (!Number.isInteger(referenceWatts) || referenceWatts < COMFORTABLE_POWER_MIN || referenceWatts > COMFORTABLE_POWER_MAX) return;
    setCalibration(current => ({ ...current, referenceWatts }));
    try {
      localStorage.setItem(COMFORTABLE_POWER_KEY, String(referenceWatts));
      setPowerNotice('Saved on this browser');
    } catch { setPowerNotice('Storage unavailable. Applies until you leave the simulator.'); }
  };
  const [stats, setStats] = useState<Stats>({ speed: 0, altitude: 45, score: 0, elapsed: 0, effortHint: 1, target: 'First ring ahead', direction: '↑' });
  const [error, setError] = useState(''), [tilt, setTilt] = useState(false), [tiltMessage, setTiltMessage] = useState('');
  const [tiltSupported, setTiltSupported] = useState(false);
  const tiltValue = useRef<FlightControls>({ steer: 0, pitch: 0 }), tiltBaseline = useRef<{ x: number; y: number } | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const leaveFullscreen = () => {
    fullscreenRequested.current = false;
    setImmersive(false);
    if (document.fullscreenElement === workspace.current) void document.exitFullscreen().catch(() => undefined);
  };
  const toggleFullscreen = async () => {
    const element = workspace.current;
    if (!element) return;
    if (fullscreenRequested.current) { leaveFullscreen(); return; }
    fullscreenRequested.current = true;
    setImmersive(true);
    if (await enterFlightFullscreen(element)) {
      if ((!fullscreenRequested.current || workspace.current !== element) && document.fullscreenElement === element) {
        await document.exitFullscreen().catch(() => undefined);
      }
    }
  };
  useEffect(() => {
    document.body.classList.toggle('skycycle-immersive', immersive);
    return () => { document.body.classList.remove('skycycle-immersive'); };
  }, [immersive]);
  useEffect(() => {
    const changed = () => {
      if (workspace.current && document.fullscreenElement === workspace.current) nativeFullscreen.current = true;
      else if (nativeFullscreen.current) { nativeFullscreen.current = false; fullscreenRequested.current = false; setImmersive(false); }
    };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape' && fullscreenRequested.current) leaveFullscreen(); };
    document.addEventListener('fullscreenchange', changed); window.addEventListener('keydown', escape);
    return () => { document.removeEventListener('fullscreenchange', changed); window.removeEventListener('keydown', escape); };
  }, []);
  const changeStatus = (next: PlayStatus) => { if (next !== 'finished') setEpilogue(false); if (next === 'ready') { setPlayRequested(false); engine.current = null; } if (next === 'paused') journal.current?.checkpoint(); else if (next === 'finished') journal.current?.finish(true); else if (next === 'ready') journal.current?.finish(); statusRef.current = next; setStatus(next); };
  useEffect(() => { calibrationRef.current = calibration; }, [calibration]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { setTiltSupported(typeof DeviceOrientationEvent !== 'undefined'); }, []);
  const source = useRef<FlightInputAdapter | null>(null);
  useEffect(() => { const input = new FlightInputAdapter(adapter); source.current = input; return () => { input.dispose(); }; }, [adapter]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target?.matches('input,select,textarea,summary') || (e.key === ' ' && target?.matches('button'))) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's', 'A', 'D', 'W', 'S', ' '].includes(e.key)) { e.preventDefault(); keys.current.add(e.key.toLowerCase()); }
      if (e.key === ' ' && !e.repeat && (statusRef.current === 'running' || statusRef.current === 'paused')) { e.preventDefault(); changeStatus(statusRef.current === 'running' ? 'paused' : 'running'); }
    };
    const up = (e: KeyboardEvent) => { keys.current.delete(e.key.toLowerCase()); };
    const blur = () => { keys.current.clear(); controls.current = { steer: 0, pitch: 0 }; tiltValue.current = { steer: 0, pitch: 0 }; if (statusRef.current === 'running') changeStatus('paused'); };
    const visibility = () => { if (document.hidden) blur(); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur); document.addEventListener('visibilitychange', visibility);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  useEffect(() => {
    if (!tilt) return;
    let received = false;
    const handler = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      received = true;
      const angle = (screen.orientation?.angle ?? (window as Window & { orientation?: number }).orientation ?? 0) * Math.PI / 180;
      const x = e.gamma * Math.cos(angle) + e.beta * Math.sin(angle), y = e.beta * Math.cos(angle) - e.gamma * Math.sin(angle);
      if (!tiltBaseline.current) tiltBaseline.current = { x, y };
      tiltValue.current = { steer: clamp((x - tiltBaseline.current.x) / 22, -1, 1), pitch: clamp(-(y - tiltBaseline.current.y) / 20, -1, 1) };
    };
    const orientation = () => { tiltBaseline.current = null; tiltValue.current = { steer: 0, pitch: 0 }; };
    window.addEventListener('deviceorientation', handler); window.addEventListener('orientationchange', orientation);
    const timeout = setTimeout(() => { if (!received) { setTilt(false); setTiltMessage('No orientation data received. Touch and keyboard controls remain available.'); } }, 4000);
    return () => { clearTimeout(timeout); window.removeEventListener('deviceorientation', handler); window.removeEventListener('orientationchange', orientation); tiltValue.current = { steer: 0, pitch: 0 }; };
  }, [tilt]);
  const enableTilt = async () => {
    if (tilt) { setTilt(false); return; }
    if (!window.isSecureContext) { setTiltMessage('Tilt requires HTTPS.'); return; }
    try {
      const Orientation = DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
      if (Orientation.requestPermission && await Orientation.requestPermission() !== 'granted') { setTiltMessage('Motion permission denied. Use touch controls.'); return; }
      tiltBaseline.current = null; setTilt(true); setTiltMessage('Tilt enabled. Your current phone position is neutral.');
    } catch { setTiltMessage('Motion access is unavailable. Use touch or keyboard controls.'); }
  };
  useEffect(() => {
    if (!host.current) return;
    const container = host.current;
    let cancelled = false, cleanup: (() => void) | undefined;
    setGraphicsReady(false); engine.current = null; setError('');
    if (!playRequested) return;
    const start = async () => {
      const amber = isAmber ? await import('./amber') : undefined;
      const egypt = isEgypt ? await import('./egypt') : undefined;
      if (cancelled) return;
      const graphics = await createGraphics(gpuFailed ? 'standard' : 'cinematic', isEgypt ? egyptQuality : isAmber ? valleyQuality : isTunnel ? palaceQuality : isSpace ? spaceQuality : 'high', environment);
      const renderer = graphics.renderer;
      if (cancelled) { graphics.dispose(); return; }
      const webGpu = graphics.label.startsWith('WebGPU');
      setGraphicsNotice(webGpu || isEgypt || isSpace ? '' : 'WebGPU is unavailable. The ride is using WebGL.');
      renderer.domElement.setAttribute('aria-label', isEgypt ? 'Akhetaten, from the Nile to the open courts of the Aten' : isTunnel ? scenery === 'palace' ? 'Cycling through The Palace of Light' : 'Cycling through kaleidoscopic tunnels in space' : environment === 'road' ? 'Road cycling race with five simulated riders' : environment === 'space' ? 'Starlight Reach, a flight from Earth to the Cosmic Ocean' : 'Three-dimensional flying bicycle in a mountain valley');

      let world;
      let valley: ReturnType<NonNullable<typeof amber>['createAmber']> | undefined;
      try {
        valley = amber?.createAmber(valleyQuality, isRoad, modeRef.current === 'arcade');
        world = valley ?? (isEgypt ? egypt!.createEgypt(egyptQuality) : createWorld(isTunnel ? palaceQuality : isSpace ? spaceQuality : 'high', environment, 'enhanced', true, scenery));
      } catch (error) { graphics.dispose(); throw error; }
      const camera = new THREE.PerspectiveCamera(60, 1, .3, 1700);
      if (frames.current) frames.current = new RideFrames();
      const disposeScene = graphicsDisposer(world, graphics);
      try {
      const newChallenge = () => isEgypt && challenge ? new EgyptChallenge(calibrationRef.current) : undefined;
      const newLotus = () => isTunnel && modeRef.current === 'arcade' ? new PaceChallenge(calibrationRef.current) : undefined;
      let ringsCollected = 0, balloonsCollected = 0;
      const newBeacons = () => isSpace && modeRef.current === 'arcade' ? new PaceChallenge(calibrationRef.current, BEACON_COUNT) : undefined;
      const skyCourse = isSky && modeRef.current === 'arcade';
      const skyTargets = skyCourse ? world.targets.length : 0;
      const earnedClimb = () => skyTargets > 0 && ringsCollected + balloonsCollected === skyTargets;
      let quest = newChallenge(), lotus = newLotus(), beacons = newBeacons();
      const challengeStats = () => ({ average: beacons ? beacons.stretchPercent : (quest ?? lotus)?.percent, columns: (quest ?? lotus)?.cleared, result: quest?.result,
        gliding: false, targets: isSpace ? HOME_TARGETS : skyTargets, cleared: beacons?.cleared ?? ringsCollected + balloonsCollected });
      const newRace = (): RoadRide => initialRace(isRoad && modeRef.current === 'arcade' ? laps * amber!.LAP_METRES : undefined);
      let race = newRace(), flow = initialFlow(), valleyCompanion = initialValleyCompanion();
      let passSequence = 0, passExpiry = 0;
      const passSides = race.riders.map(rider => Math.sign(rider.distance - race.distance));
      let postlude = 0;
      let flight = initialFlight(), score = 0, frame = 0, lastTime = performance.now(), statTime = -Infinity, accumulator = 0, hitSequence = 0;
      const targetCamera = new THREE.Vector3(), targetLook = new THREE.Vector3(), look = new THREE.Vector3(), encounterLook = new THREE.Vector3();
      const amberView = (dt: number, cadence: number) => {
        if (!valley) return flight.elapsed;
        // Show the original finish shot, return to the rider for the cool down,
        // then put the finish picture back behind the result.
        const photo = race.photo && (postlude < amber!.RACE_CODA || statusRef.current === 'finished') ? race.photo : undefined;
        const viewFlight = photo ? { ...flight, elapsed: photo.elapsed } : flight;
        const viewPostlude = isRoad && !photo ? 0 : postlude;
        const veil = valley.view({ camera, flight: viewFlight,
          race: photo ?? race, dt, cadence, companion: valleyCompanion,
          reduced: reducedEffectsRef.current, dynamic: dynamicCameraRef.current,
          qualified: earnedClimb(), postlude: viewPostlude });
        container.style.setProperty('--cloud-cover', String(veil));
        return viewFlight.elapsed + viewPostlude;
      };
      const resetCamera = () => {
        if (valley) { amberView(0, 0); return; }
        if (isEgypt) {
          egyptView(0, camera.position, look);
          camera.lookAt(look);
          return;
        }
        if (isSpace) {
          orbitPose(camera,world.bike,flight,0,0);
          return;
        }
        camera.position.set(flight.x, flight.y + 8, flight.z + 18); look.set(flight.x, flight.y + 3, flight.z - 25);
      };
      if (isRoad) amber!.roadPose(flight, race);
      resetCamera();
      // WebGPU builds its material graph from the attributes present at compilation.
      // Populate per-instance colours/transforms before warming the shaders.
      if (!valley && !isSpace) world.bike.position.set(flight.x, flight.y, flight.z);
      if (lotus) flow.bloom = 0;
      world.updateTunnel?.(flight.elapsed, flow, reducedEffectsRef.current);
      const activeEngine = { reset() { if (frames.current) frames.current = new RideFrames(); journal.current?.reset(); quest = newChallenge(); lotus = newLotus(); beacons = newBeacons(); ringsCollected = 0; balloonsCollected = 0; flight = initialFlight(); flow = initialFlow(); if (lotus) flow.bloom = 0; valleyCompanion = initialValleyCompanion(); world.resetValley?.(); race = newRace(); postlude = 0; setPassNotice(undefined); passExpiry = 0; race.riders.forEach((rider, i) => { passSides[i] = Math.sign(rider.distance - race.distance); }); if (isRoad) amber!.roadPose(flight, race); score = 0; setHitFeedback(undefined); setStats(previous => ({ ...previous, ...challengeStats(), winner: undefined, lap: 1, finishShot: false, finishTime: undefined, finishMetres: undefined, remaining: race.finishDistance, score: 0, elapsed: 0, flow: 0, multiplier: 1, inside: true, position: isRoad ? racePosition(race) : undefined, distance: 0 })); world.resetTargets(); resetCamera(); accumulator = 0; statTime = -Infinity; } };
      let needsDraw = true, lastReduced = reducedEffectsRef.current;
      const resize = () => { needsDraw = true; const { width, height } = container.getBoundingClientRect(); renderer.setSize(Math.max(1, width), Math.max(1, height)); camera.aspect = width / Math.max(height, 1); camera.updateProjectionMatrix(); };
      resize();
      try {
        if (valley) amberView(0,0);
        await graphics.prepare(world.scene, camera, world.ready);
        if (world.spaceView && !cancelled) {
          world.spaceView(camera,world.bike,0,0,false,reducedEffectsRef.current);
          graphics.render(world.scene,camera,0,reducedEffectsRef.current,0);
          await new Promise(requestAnimationFrame);
        }
        if (valley && !cancelled) {
          graphics.render(world.scene, camera, 0, reducedEffectsRef.current, 0);
          await new Promise(requestAnimationFrame);
        }
        if (isEgypt && !cancelled) {
          // First draw also uploads vertex buffers and procedural maps. Pay this
          // cost once behind Preparing graphics, before timing the first column.
          const quiet = reducedEffectsRef.current;
          world.updateEgypt?.(0, quest?.result, quiet);
          world.update(0, 0, 0);
          camera.fov = egyptFov(0, quiet);
          camera.updateProjectionMatrix();
          graphics.render(world.scene, camera, 0, quiet, 0);
          await new Promise(requestAnimationFrame);
        }
      } catch (error) {
        disposeScene();
        if (cancelled) return;
        if (webGpu) {
          setGpuFailed(true); return;
        }
        throw error;
      }
      if (cancelled) { disposeScene(); return; }
      container.appendChild(renderer.domElement); engine.current = activeEngine; setGraphicsReady(true);
      changeStatus('running');
      lastTime = performance.now();
      const observer = new ResizeObserver(resize); observer.observe(container);
      let renderFailed = false;
      graphics.onFailure?.(() => {
        if (cancelled) return;
        renderFailed = true; changeStatus('ready'); setGraphicsReady(false);
        setGraphicsNotice('WebGPU was interrupted. Start a new ride to continue.'); setGpuFailed(true);
      });
      const contextLost = (event: Event) => { event.preventDefault(); renderFailed = true; changeStatus('paused'); setError('The graphics connection was lost. Retry to start a new ride.'); };
      renderer.domElement.addEventListener('webglcontextlost', contextLost);
      const animate = (timestamp: number) => {
        frame = requestAnimationFrame(animate);
        const dt = Math.min(.1, Math.max(0, (timestamp - lastTime) / 1000)); lastTime = timestamp;
        if ((isEgypt || isAmber || isSpace) && frames.current) {
          if (document.hidden || statusRef.current !== 'running') frames.current.pause();
          else frames.current.sample(timestamp);
        }
        if (document.hidden) return;
        // Only the image continues after the finish. The diary and challenge are already closed.
        const hold = isSpace ? spaceHold(beacons?.cleared ?? 0) : amber ? (isRoad ? amber.RACE_CODA : earnedClimb() ? amber.SKY_CODA : amber.LAKE_CODA)
          : isEgypt && receivesLife(quest?.result) ? HORIZON_END - DEFAULT_RIDE_SECONDS : 0;
        const lingering = (isEgypt || modeRef.current === 'arcade') && statusRef.current === 'finished' && (isRoad ? !!race.winner : flight.elapsed >= DEFAULT_RIDE_SECONDS) && postlude < hold;
        if (lingering) {
          postlude = Math.min(hold, postlude + dt);
          if (postlude === hold) setEpilogue(false);
        }
        if ((isEgypt || isAmber || isTunnel || isSpace) && statusRef.current !== 'running' && !lingering && !needsDraw && lastReduced === reducedEffectsRef.current) return;
        needsDraw = false;
        lastReduced = reducedEffectsRef.current;
        if (statusRef.current === 'running') {
          const k = keys.current, touch = controls.current;
          const input = { steer: clamp(touch.steer + tiltValue.current.steer + (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0), -1, 1), pitch: clamp(touch.pitch + tiltValue.current.pitch + (k.has('arrowup') || k.has('w') ? 1 : 0) - (k.has('arrowdown') || k.has('s') ? 1 : 0), -1, 1) };
          const effort = source.current?.effort(Date.now(), calibrationRef.current) ?? 0;
          const goal = (quest ?? lotus ?? beacons)?.goal;
          const pace = goal ? source.current?.pace(Date.now(), goal) ?? 0 : 0;
          accumulator += dt;
          while (accumulator >= 1 / 60) {
            const previousTime = flight.elapsed;
            if (isEgypt) {
              flight.elapsed = Math.min(DEFAULT_RIDE_SECONDS, flight.elapsed + 1 / 60);
              if (quest) {
                const checkpoint = quest.step(pace);
                const points = quest.score - score;
                score = quest.score;
                if (checkpoint) setHitFeedback({ sequence: ++hitSequence, points, checkpoint, kind: 'column' });
              }
            } else if (isRoad) {
              stepRoadRide(race, effort, difficultyRef.current, 1 / 60, roadSeconds);
              amber!.roadPose(flight, race);
              if (race.photo) {
                const previousShot = postlude;
                postlude = Math.min(hold, race.elapsed - race.photo.elapsed);
                if (race.photo.elapsed === race.elapsed || (previousShot < hold && postlude === hold)) statTime = -Infinity;
              } else race.riders.forEach((rider, i) => {
                const gap = rider.distance - race.distance;
                // Require a clear gap on either side before announcing another pass.
                const side = gap > 3 ? 1 : gap < -2 ? -1 : passSides[i];
                if (side !== passSides[i]) {
                  const previousSide = passSides[i]; passSides[i] = side;
                  if (previousSide && race.elapsed > 5 && race.elapsed > passExpiry) {
                    const text = side > 0 ? `${rider.name} passed you` : `Passed ${rider.name}`;
                    setPassNotice({ sequence: ++passSequence, text: `${text} / P${racePosition(race)}` }); passExpiry = race.elapsed + 2.5;
                  }
                }
              });
              if (passExpiry && race.elapsed > passExpiry) { setPassNotice(undefined); passExpiry = 0; }
            } else if (lotus) {
              const checkpoint = stepLotusRide(lotus, flight, flow, pace);
              if (checkpoint) setHitFeedback({ sequence: ++hitSequence, points: lotus.score - score, checkpoint, kind: 'marker' });
              score = flow.score;
            } else if (isTunnel) {
              stepTunnel(flight, effort, 1 / 60); stepFlow(flow, flight, 1 / 60, true, effort > 0); score = flow.score;
            } else if (isSpace) {
              stepOrbit(flight,input,effort,assistedRef.current);
              if (beacons) {
                const checkpoint = beacons.step(pace);
                flight.elapsed = beacons.elapsed;
                if (checkpoint) {
                  setHitFeedback({ sequence: ++hitSequence, points: beacons.score - score, checkpoint, kind: 'marker' });
                  statTime = -Infinity;
                }
                score = beacons.score;
              }
            } else if (amber) {
              const prev = { ...flight };
              amber.flyAmber(flight,input,effort,1/60,assistedRef.current,world.targets,skyCourse);
              const gained = collectTargets(prev, flight, world.targets, hit => {
                world.celebrate(hit.index);
                if (hit.target.kind === 'ring') ringsCollected++; else balloonsCollected++;
                setHitFeedback({ sequence: ++hitSequence, points: hit.points, kind: hit.target.kind });
              });
              stepValleyCompanion(valleyCompanion, prev, flight, world.targets, 1 / 60, true, effort > 0);
              score += gained; if (gained) { const currentScore = score; setStats(previous => ({ ...previous, cleared: ringsCollected + balloonsCollected, score: currentScore, elapsed: flight.elapsed })); }
            }
            journal.current?.tick(environment, isEgypt ? challenge ? 'arcade' : 'scenic' : modeRef.current, bikeStateRef.current, Date.now(), isRoad ? race.elapsed - previousTime : 1 / 60, {
              score, raceWinner: race.winner, raceLaps: race.finishDistance ? laps : undefined,
              raceSeconds: race.photo?.elapsed, raceMetres: race.photo?.distance, position: isRoad ? racePosition(race) : 0,
              metres: isEgypt ? routeSeconds(flight.elapsed,quest?.result)*EGYPT_SPEED : isRoad ? race.distance : 0,
              egyptChallenge: !!quest, rings: ringsCollected, balloons: balloonsCollected,
              inside: isTunnel && flow.inside, streak: isTunnel ? flow.streak : 0
            });
            accumulator -= 1 / 60;
            if (isRoad ? !!race.winner && race.elapsed >= roadSeconds : isEgypt ? flight.elapsed >= DEFAULT_RIDE_SECONDS : timedRideFinished(modeRef.current, flight.elapsed)) {
              if (!isRoad) flight.elapsed = DEFAULT_RIDE_SECONDS;
              const finalScore = score;
              setStats(previous => ({ ...previous, ...challengeStats(), score: finalScore, elapsed: flight.elapsed, winner: race.winner,
                finishTime: race.photo?.elapsed, finishMetres: race.photo?.distance, finishShot: false,
                position: isRoad ? racePosition(race) : undefined, distance: race.distance }));
              if ((isAmber && postlude < hold) || isSpace || (isEgypt && receivesLife(quest?.result))) setEpilogue(true);
              changeStatus('finished');
              break;
            }
            if (isSky && amber!.loopFlight(flight)) world.resetTargets();
          }
        } else if (!isEgypt) accumulator = 0;
        if (!valley && !isSpace) {
          world.bike.position.set(flight.x, flight.y, flight.z);
          world.bike.rotation.set(flight.pitch, -flight.heading, -flight.bank, 'YXZ');
        }
        world.updateTunnel?.(flight.elapsed, flow, reducedEffectsRef.current);
        world.updateValley?.(flight.elapsed, valleyCompanion, reducedEffectsRef.current);
        const effortForAnimation = source.current?.effort(Date.now(), calibrationRef.current) ?? 0;
        const riderCadence = cyclingCadence(bikeStateRef.current, Date.now(), calibrationRef.current.referenceCadence * effortForAnimation);
        // Interpolate the camera on high-refresh screens. Scoring stays on exact 60 Hz ticks.
        const sceneTime = isEgypt ? Math.min(DEFAULT_RIDE_SECONDS, flight.elapsed + accumulator) + postlude : flight.elapsed;
        const routeTime = isEgypt ? routeSeconds(sceneTime, quest?.result) : flight.elapsed;
        world.updateEgypt?.(sceneTime, quest?.result, reducedEffectsRef.current, effortForAnimation);
        world.update(routeTime, statusRef.current === 'running' ? flight.thrust : .08, !isRoad && statusRef.current !== 'running' ? 0 : dt, riderCadence);
        let renderTime = flight.elapsed;
        if (valley) renderTime = amberView(lingering || statusRef.current === 'running' ? dt : 0, riderCadence);
        else if (isEgypt) {
          egyptView(routeTime, targetCamera, targetLook, quest?.result, reducedEffectsRef.current);
          camera.position.copy(targetCamera);
          look.copy(targetLook);
          const fov = egyptFov(routeTime, reducedEffectsRef.current);
          if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
        } else if (isTunnel) {
          palaceView(flight,camera,targetCamera,targetLook,encounterLook,!!lotus,!!lotus?.qualified,scenery);
        } else if (!isSpace) {
        targetCamera.set(flight.x - Math.sin(flight.heading) * 18, flight.y + 8, flight.z + Math.cos(flight.heading) * 18);
        targetLook.set(flight.x + Math.sin(flight.heading) * 28, flight.y + 3 + flight.pitch * 14, flight.z - Math.cos(flight.heading) * 28);
        }
        if (!valley && !isSpace) {
          camera.position.lerp(targetCamera, 1 - Math.exp(-dt * 4));
          look.lerp(targetLook, 1 - Math.exp(-dt * 4));
          camera.lookAt(look);
        }
        if (world.spaceView) {
          const orbitTime = travelTime(flight,statusRef.current === 'running' ? accumulator : 0);
          orbitPose(camera,world.bike,flight,orbitTime,postlude);
          world.spaceView(camera,world.bike,orbitTime,postlude,homecoming(beacons?.cleared ?? 0),reducedEffectsRef.current);
          if (postlude>0) {
            const homeLabel = THREE.MathUtils.smoothstep(postlude,19,20.5)*(1-THREE.MathUtils.smoothstep(postlude,23,24.5));
            container.parentElement?.style.setProperty('--home-label',String(homeLabel));
          }
        }
        if (renderFailed) return;
        try { graphics.render(world.scene, camera, renderTime, reducedEffectsRef.current, dt); }
        catch {
          renderFailed = true; changeStatus('ready');
          if (webGpu) { setGraphicsNotice('WebGPU was interrupted. Start a new ride to continue.'); setGpuFailed(true); }
          else setError('Graphics stopped. Retry to start a new ride.');
          return;
        }
        if (timestamp - statTime > 500) {
          const next = world.targets.find(t => !t.bonus && !t.hit && t.z < flight.z);
          const guidance = raceGuidance(race, modeRef.current === 'arcade');
          if (isEgypt) setStats({ ...challengeStats(), speed: EGYPT_SPEED * 3.6, altitude: 0, score, elapsed: flight.elapsed, effortHint: 1, target: egyptChapter(flight.elapsed), direction: '' });
          else if (isRoad) setStats({ winner: race.winner, finishTime: race.photo?.elapsed, finishMetres: race.photo?.distance,
            finishShot: !!race.photo && postlude < hold, lap: Math.min(laps, 1 + Math.floor(race.distance / amber!.LAP_METRES)),
            remaining: race.finishDistance && !race.winner ? metresToLeaderFinish(race) : undefined,
            place: amber!.ridingLabel(race.distance * amber!.SCENE_SCALE + (race.finishDistance ? amber!.START_STATION : 0)),
            speed: race.speed * 3.6, altitude: 0, score: 0, elapsed: race.elapsed, effortHint: guidance.effort,
            target: guidance.target, direction: '>', position: racePosition(race), distance: race.distance,
            rivals: race.winner ? undefined : race.riders.map(r => ({ name: r.name, gap: r.distance - race.distance })) });
          else if (isSky) {
            const change = next ? next.y - flight.y - 3.2 : 0;
            const kind = next?.blue ? 'Blue ring' : next?.kind === 'balloon' ? 'Balloon' : 'Ring';
            const gliding = skyCourse && !next;
            const toVillage = Math.max(0, Math.round(amber!.PASS.village - amber!.courseDistance(flight)));
            setStats({ ...challengeStats(), gliding, place: amber!.flyingLabel(flight, postlude, earnedClimb()), speed: flight.speed * 3.6,
              altitude: amber!.flightPose(flight).y, score, elapsed: flight.elapsed, effortHint: courseEffortHint(flight,next),
              target: next ? kind + ' · ' + Math.round(flight.z - next.z) + ' m'
                : gliding ? 'St. Leonhard · ' + toVillage + ' m' : 'Follow the river',
              direction: change > 3 ? '↗' : change < -3 ? '↘' : '→' });
          }
          else if (lotus) {
            const d = distanceAt(flight.z);
            const target = lotus.qualified && flight.elapsed >= LOTUS_PASS + 1
              ? flight.elapsed >= 294 ? 'The Cosmic Dawn' : 'Beyond the Lotus'
              : d >= 2510 ? 'The Lotus' : chapters[chapterAt(d)];
            setStats({ ...challengeStats(), speed: flight.speed * 3.6, altitude: flight.y, score, elapsed: flight.elapsed, effortHint: 1, target, direction: '' });
          }
          else if (isTunnel) {
            const d = distanceAt(flight.z), hint = tunnelHint(flight);
            const place = d % JOURNEY_LENGTH >= 2510 ? 'The Lotus' : chapters[chapterAt(d)];
            const guide = !flow.inside ? 'Return to the light' : chapterAt(d) === 5 ? 'Follow the open centre' : 'Follow the light';
            setStats({ speed: flight.speed * 3.6, altitude: flight.y, score, elapsed: flight.elapsed, effortHint: hint,
              target: `${place} | ${guide}`, direction: hint > 1.025 ? '↑' : hint < .975 ? '↓' : '→',
              flow: flow.charge, multiplier: flow.multiplier, inside: flow.inside });
          }
          else if (isSpace) setStats({ ...challengeStats(), speed: flight.speed * 3.6, altitude: flight.y, score,
            elapsed: flight.elapsed, effortHint: 1, target: '', direction: '' });
          statTime = timestamp;
        }
      };
      frame = requestAnimationFrame(animate);
      cleanup = () => { journal.current?.reset(); cancelAnimationFrame(frame); observer.disconnect(); renderer.domElement.removeEventListener('webglcontextlost', contextLost); disposeScene(); renderer.domElement.remove(); if (engine.current === activeEngine) engine.current = null; };
      } catch (error) { disposeScene(); throw error; }
    };
    void start().catch(() => { if (!cancelled) setError('3D graphics could not start.'); });
    return () => { cancelled = true; cleanup?.(); };
  }, [environment, gpuFailed, graphicsAttempt, playRequested, challenge, laps, egyptQuality, valleyQuality, palaceQuality, spaceQuality, scenery]);
  const launch = () => { if (!engine.current) { setPlayRequested(true); return; } engine.current.reset(); changeStatus('running'); };
  const preparing = playRequested && !graphicsReady;
  const freshValue = (v: number | undefined, at: number | undefined) => v !== undefined && Date.now() - (at ?? state.sample.timestamp) < 3000 && ['simulated', 'connected'].includes(state.status) ? Math.round(v) : '—';
  const effortUnit = state.sample.watts === undefined && state.sample.cadence !== undefined ? 'RPM' : 'W';
  const suggestedEffort = Math.round((effortUnit === 'RPM' ? calibration.referenceCadence : calibration.referenceWatts) * stats.effortHint / calibration.gain);
  const canChooseBike = state.status === 'reconnecting' || state.status === 'disconnected' || state.status === 'error' || state.telemetryStale;
  const bikeWarning = state.status === 'reconnecting' ? 'Reconnecting bike…'
    : state.status === 'connecting' ? 'Connecting bike…'
    : state.status === 'disconnected' || state.status === 'error' ? 'Bike disconnected · thrust is fading'
    : state.telemetryStale ? 'No recent bike telemetry' : undefined;
  const roadRace = isRoad && mode === 'arcade';
  const cooling = roadRace && !!stats.winner;
  const finishShot = cooling && !!stats.finishShot && status === 'running';
  const quietView = (epilogue || finishShot || (immersive && status === 'running')) && !error;
  const reception = isEgypt && receivesLife(stats.result) && stats.elapsed >= 282 && (status === 'running' || epilogue);
  const egyptLabel = stats.result === 'sealed' ? 'The outer court'
    : stats.result === 'stars' && stats.elapsed >= ASCENT_TIME && status === 'finished' ? 'Above Akhetaten · +500'
    : stats.elapsed >= GATE_TIME && stats.elapsed < 280 && challenge ? 'The sanctuary opens'
    : egyptChapter(stats.elapsed);
  const dawn = lotusRide && stats.elapsed >= DEFAULT_RIDE_SECONDS && (stats.average ?? 0) >= 100;
  const lotusLabel = dawn ? '+' + DAWN_BONUS + ' bonus' : stats.elapsed < 281 ? 'Lotus Challenge'
    : (stats.average ?? 0) >= 100 ? 'Lotus opened' : 'Lotus stayed closed';
  const amberTitle = isRoad ? 'The Road Race' : 'Above the Wachau';
  const courseCleared = isSky && mode === 'arcade' && !!stats.targets && stats.cleared === stats.targets;
  const skyEarned = courseCleared && stats.elapsed >= DEFAULT_RIDE_SECONDS;
  const rideSummary = lotusRide || (isEgypt && challenge)
    ? `${lotusRide ? lotusLabel : egyptLabel} · ${stats.average ?? 0}% of goal · ${stats.columns ?? 0}/${CHECKPOINT_COUNT} ${lotusRide ? 'markers' : 'columns'} · ${stats.score} points`
    : isEgypt ? egyptChapter(stats.elapsed)
    : beaconRide ? `${stats.score} points · ${stats.cleared ?? 0}/${BEACON_COUNT} legs`
    : isSpace ? 'Scenic ride'
    : isSky && mode === 'arcade' ? `${stats.score} points · ${stats.cleared ?? 0}/${stats.targets ?? 0} targets`
    : cooling ? `Place ${stats.position} of 6 · ${Math.round(stats.finishMetres ?? 0)} m in ${clock(stats.finishTime ?? 0)}`
    : isRoad ? `Place ${stats.position ?? 3} of 6 · ${Math.round(stats.distance ?? 0)} m`
    : `${stats.score} points`;
  const place = isSpace ? locationAt(stats.elapsed) : undefined;
  const returned = homecoming(stats.cleared ?? 0);
  const countdown = isEgypt || (!isRoad && mode === 'arcade');
  const rideTime = countdown ? Math.max(0, DEFAULT_RIDE_SECONDS - stats.elapsed) : stats.elapsed;
  return <section ref={workspace} aria-label="Flight simulator" className={`flight-workspace ${immersive ? 'immersive' : ''} ${isAmber ? 'amber-theme' : ''} ${epilogue || finishShot ? 'amber-hold' : ''} ${reception ? 'reception' : ''} ${isTunnel ? 'space-theme palace-theme' : isSpace ? 'space-theme orbit-theme' : isRoad ? 'road-theme' : isEgypt ? 'egypt-theme' : ''}`}>
    <div className="flight-toolbar">
      {!quietView && <select className="flight-world" aria-label="World" value={environment} onChange={e => changeEnvironment(e.target.value as Environment)}>
        {Object.entries(WORLD_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>}
      <div className="flight-actions">
        {status === 'running' && !error && <button className="secondary" onClick={() => changeStatus('paused')}>Pause</button>}
        {!quietView && <button className="secondary" aria-expanded={showSettings} onClick={() => {
          setShowSettings(!showSettings);
          if (status === 'running') changeStatus('paused');
        }}>Settings</button>}
        <button className="secondary" onClick={() => void toggleFullscreen()}>{immersive ? 'Exit full screen' : 'Full screen'}</button>
      </div>
    </div>
    <div className="flight-view">
      <div className="scene-host" ref={host}/>
      {place && status === 'running' && place.age < 8 && <div className="orbit-place" key={place.title}>{place.title}<small>{place.subtitle}</small></div>}
      {isSpace && epilogue && returned && <div className="orbit-home">Home.</div>}
      {status === 'running' && !error && !finishShot && <div className="flight-hud">
        {(isEgypt && challenge || lotusRide) && <>
          <Hud value={stats.average ?? 0} unit="%" label="AVG / GOAL"/>
          <Hud value={stats.score} label="SCORE" pulse={stats.score}/>
        </>}
        {beaconRide && <>
          <Hud label="LEG / GOAL" value={stats.average ?? '–'} unit="%"/>
          <Hud label="HOME" value={returned ? 'Earned' : (stats.cleared ?? 0) + '/' + HOME_TARGETS}/>
          <Hud label="SCORE" value={stats.score} pulse={stats.score}/>
        </>}
        {isSpace && !beaconRide && <Hud value={Math.round(stats.speed)} unit="KM/H" label="SPEED"/>}
        {isSky && mode === 'arcade' && <Hud value={stats.targets ? `${stats.cleared}/${stats.targets}` : '–'} label="TARGETS"/>}
        {!isEgypt && !lotusRide && !isSpace && <>
        {cooling ? <Hud value={stats.winner!} label="WINNER"/>
          : courseCleared ? <Hud value="Earned" label="CLIMB"/>
          : isSky && stats.gliding ? <Hud value={freshValue(state.sample.cadence, state.sample.cadenceAt)} unit="RPM" label="CADENCE"/>
          : <Hud value={suggestedEffort} unit={effortUnit} label="AIM FOR"/>}
        {!(isSky && mode === 'arcade') && <Hud value={Math.round(stats.speed)} unit="KM/H" label="SPEED"/>}
        {roadRace && laps > 1 && !cooling && <Hud value={`${stats.lap ?? 1}/${laps}`} label="LAP"/>}
        {cooling ? <Hud value={clock(Math.max(0, Math.ceil(roadSeconds - stats.elapsed)))} label="COOL DOWN"/>
          : roadRace ? <Hud value={Math.max(0,Math.ceil(stats.remaining ?? 0))} unit="M" label="RACE LEFT"/> : !immersive && <Hud value={Math.round(isRoad ? stats.distance ?? 0 : stats.altitude)} unit="M" label={isRoad ? 'DISTANCE' : 'ALTITUDE'}/>}
        {isRoad ? <Hud value={`${stats.position ?? 3}/6`} label={cooling ? "FINISHED" : "POSITION"}/> : <Hud value={stats.score} label="SCORE" pulse={stats.score}/>}
        </>}
        <Hud value={clock(rideTime)} label={countdown ? 'TIME LEFT' : 'RIDE TIME'}/>
      </div>}
      {hitFeedback && status === 'running' && (!immersive || isEgypt || lotusRide || isAmber || beaconRide) && <div key={hitFeedback.sequence} className={`hit-feedback ${hitFeedback.kind}${isEgypt ? ' egypt-points' : ''}`} role="status" aria-live="polite">
        {hitFeedback.checkpoint ? <>
          <strong>{hitFeedback.points ? '+' + hitFeedback.points : hitFeedback.checkpoint.percent + '%'}</strong>
          <span>{beaconRide ? 'Leg' : lotusRide ? 'Blue marker' : 'Pair'} {hitFeedback.checkpoint.index}/{beaconRide ? BEACON_COUNT : CHECKPOINT_COUNT} · {hitFeedback.points ? 'Cleared!' : 'Below goal'}</span>
        </> : <>
          <strong>+{hitFeedback.points}</strong>
          <span>{hitFeedback.kind === 'stars' ? (isEgypt ? 'Ascent' : 'ASCENSION!') : isAmber ? hitFeedback.kind === 'balloon' ? 'Balloon' : hitFeedback.points === 200 ? 'Blue ring' : 'Ring' : hitFeedback.kind === 'ring' ? 'RING CLEARED!' : 'BALLOON POPPED!'}</span>
        </>}
      </div>}
      {isAmber && !finishShot && stats.place && (status === 'running' || (epilogue && skyEarned)) && <div className="amber-place" key={stats.place}>{stats.place}</div>}
      {status === 'running' && (isEgypt || lotusRide) && <div key={lotusRide ? stats.target : undefined} className={lotusRide ? "ride-place palace-title" : "ride-place"}>{isEgypt ? egyptLabel : stats.elapsed === 0 ? chapters[0] : stats.target}</div>}
      {status === 'running' && !isEgypt && !lotusRide && !isSpace && !immersive && !cooling && <div className="target-guide"><b>{stats.direction}</b><span>{stats.target}</span></div>}
      {isRoad && !cooling && status === 'running' && !immersive && <>
        {passNotice && <div key={passNotice.sequence} className="race-pass" role="status">{passNotice.text}</div>}
        {mode === 'arcade' && (stats.remaining ?? Infinity) <= 130 && <div className="race-sprint">FINAL SPRINT</div>}
        <div className="race-pack" aria-label="Rider gaps">{stats.rivals?.map(rider => <span key={rider.name}>{rider.name} {Math.abs(Math.round(rider.gap))} m {rider.gap > 0 ? 'ahead' : 'behind'}</span>)}</div>
      </>}
      {keepAwake && awake.kind === 'unavailable' && status === 'running' && !bikeWarning && !state.dataWarning &&
        <div className="flight-warning" role="status">Screen may sleep. Check Auto-Lock or Bluefy settings.</div>}
      {state.dataWarning && status === 'running' && !bikeWarning && <div role="alert" className="flight-warning measurement-warning">Bike data rejected. Check the FTMS layout in Bike diagnostics.</div>}
      {bikeWarning && status === 'running' && <div className="flight-warning"><span role="status">{bikeWarning}</span>{canChooseBike && <button onClick={chooseBike}>Choose bike</button>}{state.status !== 'connected' && <button onClick={simulate}>Use simulation</button>}</div>}
      {!showSettings && ((!epilogue && status !== 'running') || error) && <div className={status === 'finished' ? lotusRide ? 'flight-overlay ride-finished dawn-finish' : 'flight-overlay ride-finished' : 'flight-overlay'}>
        <div className={isEgypt && status === 'finished' && stats.elapsed >= DEFAULT_RIDE_SECONDS && receivesLife(stats.result) ? 'ride-menu river-summary' : 'ride-menu'}>
          {isAmber && !error && <span className="amber-kicker">Amber Valley</span>}
          <h2>{error ? 'Graphics unavailable' : status === 'finished' ? dawn ? 'The Cosmic Dawn' : lotusRide && stats.elapsed >= DEFAULT_RIDE_SECONDS ? 'At the Lotus' : isRoad && stats.winner ? (stats.winner === 'You' ? 'You win!' : stats.winner + ' wins') : 'Ride complete' : status === 'paused' ? 'Ride paused' : isAmber ? amberTitle : WORLD_NAMES[environment]}</h2>
          {error && <p role="alert">{error}</p>}
          {!error && status === 'finished' && <p>{rideSummary}{cooling && stats.finishTime === stats.elapsed ? null : <> · {cooling && 'Ride '}{clock(stats.elapsed)}</>}</p>}
          {!error && status === 'ready' && <>
            {isEgypt ? <>
              <p>Akhetaten · Horizon of the Aten</p>
              <div className="mode-select" aria-label="Egypt ride mode">
                <button aria-pressed={challenge} onClick={() => setChallenge(true)}>Star challenge<small>5 minutes</small></button>
                <button aria-pressed={!challenge} onClick={() => setChallenge(false)}>Explore<small>5 minutes · no points</small></button>
              </div>
              <p>{challenge ? 'Each pair earns 100 points if you average your goal or higher over the preceding 30 seconds. Average at least 100% by 4:30 to enter the sanctuary and ascend. Beat the goal for 500 more.' : 'Follow the Nile through the painted halls of Thebes to the sunlit courts of Akhetaten. Pedal at your own pace.'}</p>
            </> : <div className="mode-select" aria-label="Ride mode">
              <button type="button" aria-pressed={mode === 'scenic'} onClick={() => setMode('scenic')}>{isRoad ? 'Group ride' : 'Scenic ride'}<small>Unlimited</small></button>
              <button type="button" aria-pressed={mode === 'arcade'} onClick={() => setMode('arcade')}>{isRoad ? 'Road race' : isTunnel ? 'Lotus Challenge' : isSpace ? 'Pace challenge' : 'Arcade course'}<small>{isRoad ? laps === 1 ? 'One lap' : `${laps} laps` : '5 minutes'}</small></button>
            </div>}
            {isRoad && <div className="race-options">
              {roadRace && <label className="race-pace">Laps<select disabled={preparing} value={laps} onChange={e => setLaps(Number(e.target.value))}>
                {[1,2,3,4,5].map(count => <option key={count} value={count}>{count}</option>)}
              </select></label>}
              <label className="race-pace">Pack pace<select value={difficulty} onChange={e => setDifficulty(e.target.value as RaceDifficulty)}><option value="gentle">Gentle</option><option value="moderate">Moderate</option><option value="challenging">Challenging</option></select></label>
            </div>}
          </>}
          {!error && status === 'ready' && isAmber && <p>{isRoad
            ? mode === 'arcade' ? `The first front wheel across the line on the final lap wins. Finish early and cool down until ${clock(roadSeconds)}.` : 'Follow the pack along the river and through the vineyards for as many laps as you like.'
            : mode === 'arcade' ? 'Clear every ring and balloon through the castle to earn the climb above St. Leonhard. Blue rings earn 100 extra points.' : 'Fly to Spiegelsee and back. Stay on course for 30 seconds to meet the robin.'}</p>}
          {!error && status === 'ready' && isSpace && <p>{mode === 'arcade'
            ? <>Average your goal or higher over a 30-second leg to earn 100 points. Reach your goal on {HOME_TARGETS} of {BEACON_COUNT} legs to fly home.</>
            : 'Fly past the Moon and Saturn, through the galaxies and back to Earth at your own pace.'}</p>}
          {!error && status === 'ready' && lotusRide && <p>Each blue marker earns 100 points if you average your goal or higher for 30 seconds. Average at least 100% by 4:30 to fly through the lotus and finish for 500 bonus points.</p>}
          {!error && status === 'ready' && <p>{(isEgypt && challenge || lotusRide || isSky || isSpace) && effortUnit === 'RPM' ? <>Cadence goal <strong>{calibration.referenceCadence} RPM</strong></> : <>Comfortable power <strong>{calibration.referenceWatts} W</strong></>}</p>}
          <div className="ride-actions">
            {error ? <button className="primary" onClick={() => {
              changeStatus('ready'); setGpuFailed(false); setGraphicsAttempt(value => value + 1); setPlayRequested(true);
            }}>Retry</button> : <button disabled={preparing} className="primary" onClick={() => status === 'paused' ? changeStatus('running') : launch()}>
              {preparing ? 'Preparing graphics…' : status === 'paused' ? 'Resume' : status === 'finished' ? 'Ride again' : 'Play'}
            </button>}
            {!error && status === 'finished' && roadRace && <button className="secondary" onClick={() => changeStatus('ready')}>Race setup</button>}
            {!error && status === 'paused' && <button className="secondary" onClick={() => changeStatus('finished')}>Finish &amp; save</button>}
            {canChooseBike && <button className="secondary" onClick={chooseBike}>Choose bike</button>}
            {state.status !== 'simulated' && state.status !== 'connected' && <button className="secondary" onClick={simulate}>Use simulation</button>}
          </div>
        </div>
      </div>}
      {status === 'running' && !assisted && !isEgypt && !isRoad && !isTunnel && <SteeringZones controls={controls}/>}
      {!immersive && <div className="flight-bottom">
        <span>{state.status === 'simulated' ? 'Simulation' : state.status === 'connected' ? 'Bluetooth bike' : 'Bike offline'}</span>
        <span>{freshValue(state.sample.cadence, state.sample.cadenceAt)} RPM · {freshValue(state.sample.watts, state.sample.wattsAt)} W</span>
      </div>}
    </div>
    {showSettings && <div className="panel flight-settings" role="region" aria-label="Flight settings">
      <div className="panel-heading"><h3>Flight settings</h3><button className="text-button" onClick={() => setShowSettings(false)}>Close settings</button></div>
      {(isEgypt || isAmber || isTunnel || isSpace) && <>
        <small className="muted">{isAmber ? 'Amber Valley' : isTunnel ? WORLD_NAMES.kaleidoscope : isSpace ? WORLD_NAMES.space : 'Akhetaten'} · {BUILD_INFO.commit}</small>
        <div className="flight-options egypt-options">
          {isTunnel && <label>Scenery<select disabled={playRequested} value={scenery} onChange={e => {
            const next = e.target.value as Scenery;
            setScenery(next);
            try { localStorage.setItem('skycycle.scenery', next); } catch { /* Optional. */ }
          }}><option value="tunnels">Pulsing tunnels</option><option value="palace">The Palace of Light</option></select></label>}
          <label>{isAmber ? 'Valley detail' : isTunnel ? 'Kaleidoscope detail' : isSpace ? 'Space detail' : 'Egypt detail'}<select disabled={playRequested} value={isAmber ? valleyQuality : isTunnel ? palaceQuality : isSpace ? spaceQuality : egyptQuality} onChange={e => {
            const quality = e.target.value as Quality;
            if (isAmber) setValleyQuality(quality); else if (isTunnel) setPalaceQuality(quality); else if (isSpace) setSpaceQuality(quality); else setEgyptQuality(quality);
            try { localStorage.setItem(isAmber ? 'skycycle.valleyQuality' : isTunnel ? 'skycycle.palaceQuality' : isSpace ? 'skycycle.spaceQuality' : 'skycycle.egyptQuality', quality); } catch { /* Optional. */ }
          }}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          <label><input type="checkbox" checked={diagnostics} onChange={e => {
            frames.current = e.target.checked ? new RideFrames() : null;
            setDiagnostics(e.target.checked);
          }}/> Frame stats · local only</label>
        </div>
        {playRequested && <small className="muted">Reset ride to change {isTunnel ? 'scenery or detail' : 'detail'}.</small>}
        {beaconRide && status === 'paused' && <small className="muted">Goal changes apply to your next pace challenge.</small>}
        {diagnostics && <p className="muted">{frames.current?.summary()}</p>}
      </>}
      <div className="settings-grid">
        <div className="power-setting">
          <label htmlFor="comfortable-watts">Comfortable power</label>
          <div className="power-buttons">
            <button type="button" className="secondary" aria-label="Decrease comfortable power by one watt" disabled={calibration.referenceWatts <= COMFORTABLE_POWER_MIN} onClick={() => setPower(calibration.referenceWatts - 1)}>-</button>
            <strong>{calibration.referenceWatts} W</strong>
            <button type="button" className="secondary" aria-label="Increase comfortable power by one watt" disabled={calibration.referenceWatts >= COMFORTABLE_POWER_MAX} onClick={() => setPower(calibration.referenceWatts + 1)}>+</button>
          </div>
          <input id="comfortable-watts" type="range" min={COMFORTABLE_POWER_MIN} max={COMFORTABLE_POWER_MAX} step={COMFORTABLE_POWER_STEP} value={calibration.referenceWatts} onChange={e => setPower(e.currentTarget.valueAsNumber)}/>
          <small role="status">{powerNotice}</small>
        </div>
        <label>Cadence reference <strong>{calibration.referenceCadence} RPM</strong><input type="range" min="30" max="100" value={calibration.referenceCadence} onChange={e => setCalibration({ ...calibration, referenceCadence: +e.target.value })}/></label>
        {!lotusRide && <label>Thrust gain <strong>{calibration.gain.toFixed(2)}×</strong><input type="range" min=".5" max="1.5" step=".05" value={calibration.gain} onChange={e => setCalibration({ ...calibration, gain: +e.target.value })}/></label>}
      </div>
      <div className="flight-options">
        {!isEgypt && !isRoad && !isTunnel && <label><input type="checkbox" checked={assisted} onChange={e => setAssisted(e.target.checked)}/> Auto-steering</label>}
        <label><input type="checkbox" checked={reducedEffects} onChange={e => setReducedEffects(e.target.checked)}/> Reduced effects</label>
        {isRoad && <label><input type="checkbox" checked={dynamicCamera} onChange={e => setDynamicCamera(e.target.checked)}/> Dynamic race camera</label>}
        <label><input type="checkbox" checked={keepAwake} onChange={e => setKeepAwake(e.target.checked)}/> Keep screen awake</label>
      </div>
      {isRoad && status === 'paused' && <label className="race-pace settings-pace">Pack pace<select value={difficulty} onChange={e => setDifficulty(e.target.value as RaceDifficulty)}><option value="gentle">Gentle</option><option value="moderate">Moderate</option><option value="challenging">Challenging</option></select></label>}
      {keepAwake && <p className="muted" role="status">{awake.message}</p>}
      {graphicsNotice && <p className="muted" role="status">{graphicsNotice}</p>}
      <div className="tilt-row">
        {tiltSupported && !isEgypt && !isRoad && !isTunnel && <button className="secondary" onClick={enableTilt}>{tilt ? 'Disable tilt' : 'Enable tilt'}</button>}
        {tilt && !isEgypt && !isRoad && !isTunnel && <button className="secondary" onClick={() => { tiltBaseline.current = null; }}>Recenter tilt</button>}
        {state.status !== 'simulated' && <button className="secondary" onClick={simulate}>Use simulation</button>}
        <button className="secondary" onClick={() => { engine.current?.reset(); changeStatus('ready'); setShowSettings(false); }}>Reset ride</button>
      </div>
      {tiltMessage && <p role="status" className="muted">{tiltMessage}</p>}
    </div>}
  </section>;
}
function Hud({ value, unit, label, pulse }: { value: string | number; unit?: string; label: string; pulse?: number }) { return <div><span>{label}</span><strong key={pulse} className={pulse ? 'score-changed' : undefined}>{value}<small>{unit}</small></strong></div>; }
function SteeringZones({ controls }: { controls: React.RefObject<FlightControls> }) {
  const held = useRef(new Map<number, number>());
  const [active, setActive] = useState<number[]>([]);
  const update = (id: number, direction?: number) => {
    if (direction === undefined) held.current.delete(id); else held.current.set(id, direction);
    const directions = [...held.current.values()];
    controls.current.steer = clamp(directions.reduce((sum, d) => sum + d, 0), -1, 1);
    setActive(directions);
  };
  useEffect(() => {
    const clear = () => { held.current.clear(); controls.current.steer = 0; setActive([]); };
    const visibility = () => { if (document.hidden) clear(); };
    window.addEventListener('blur', clear); document.addEventListener('visibilitychange', visibility);
    return () => { window.removeEventListener('blur', clear); document.removeEventListener('visibilitychange', visibility); held.current.clear(); controls.current.steer = 0; };
  }, [controls]);
  return <div className="steering-zones" aria-label="Manual steering touch zones">{[-1, 1].map(direction => <button
    key={direction} className={`steer-zone ${direction < 0 ? 'left' : 'right'} ${active.includes(direction) ? 'is-held' : ''}`}
    aria-label={`Hold to steer ${direction < 0 ? 'left' : 'right'}`}
    onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); update(e.pointerId, direction); }}
    onPointerUp={e => update(e.pointerId)} onPointerCancel={e => update(e.pointerId)} onLostPointerCapture={e => update(e.pointerId)}
    onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); update(direction - 10, direction); } }}
    onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); update(direction - 10); } }}
    onBlur={() => update(direction - 10)}
  ><span aria-hidden="true"><b>{direction < 0 ? '\u2039' : '\u203a'}</b>HOLD {direction < 0 ? 'LEFT' : 'RIGHT'}</span></button>)}</div>;
}
