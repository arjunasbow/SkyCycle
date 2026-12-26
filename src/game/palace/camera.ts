import * as THREE from 'three';
import { distanceAt, JOURNEY_LENGTH, routeX, routeY, LOTUS_PASS, type Scenery } from '../kaleidoscope';
import { mandalaDistanceAt, lotusDistanceAt, mandalaGapAt, lotusGapAt } from '../mandala-encounter';
import type { FlightState } from '../flight';

export function palaceView(
  flight: FlightState,
  camera: THREE.PerspectiveCamera,
  targetCamera: THREE.Vector3,
  targetLook: THREE.Vector3,
  encounterLook: THREE.Vector3,
  challenge: boolean,
  qualified: boolean,
  scenery: Scenery = 'tunnels'
) {
  targetCamera.set(flight.x - Math.sin(flight.heading) * 12, flight.y + 8.15, flight.z + 16);
  targetLook.set(flight.x + Math.sin(flight.heading) * 45, flight.y + 8, flight.z - 65);
  const distance = distanceAt(flight.z);
  const phase = distance % JOURNEY_LENGTH;
  if (scenery === 'tunnels' && (!challenge || distance < 2040)) {
    const follow =
      (1 - THREE.MathUtils.smoothstep(phase, 1860, 2040)) *
      (distance >= JOURNEY_LENGTH ? THREE.MathUtils.smoothstep(phase, 0, 60) : 1);
    targetCamera.y -= 1.25 * follow;
    targetLook.y -= 1.6 * follow;
  }
  const flower = phase >= 2480;
  const encounter = flower ? lotusDistanceAt(distance) : mandalaDistanceAt(distance),
    ahead = encounter - distance;
  // Restore the normal field of view as the rider enters the flower.
  const exit = qualified ? THREE.MathUtils.smoothstep(flight.elapsed, 275, LOTUS_PASS) : 0;
  // Leave room for both wingtips in portrait, including after the crossing.
  const cruiseZoom = Math.min(1, camera.aspect / 0.62);
  const zoom =
    cruiseZoom +
    (0.83 * Math.min(1, camera.aspect) - cruiseZoom) *
      THREE.MathUtils.smoothstep(phase, 2020, 2240) *
      (challenge ? 1 - exit : 1 - THREE.MathUtils.smoothstep(phase, 2660, 2760));
  if (camera.zoom !== zoom) {
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }
  const focus =
    (flower ? lotusGapAt(distance) * THREE.MathUtils.smoothstep(phase, 2480, 2550) : mandalaGapAt(distance)) *
    THREE.MathUtils.smoothstep(ahead, 20, 100);
  encounterLook.set(routeX(encounter), routeY(encounter) - (flower ? 6 : 12), 110 - encounter);
  targetLook.lerp(encounterLook, focus);
  if (qualified) {
    const exit = THREE.MathUtils.smoothstep(flight.elapsed, 279, LOTUS_PASS);
    encounterLook.set(flight.x, flight.y + 8, flight.z - 65);
    targetLook.lerp(encounterLook, exit);
  }
}
