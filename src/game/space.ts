import * as T from 'three';
import type { Quality } from './world';
import { ease, stage } from './orbit/stage';
import { earthAndMoon } from './orbit/earth';
import { basin, cathedral } from './orbit/stone';
import { iceField, observatory } from './orbit/near';
import { kingdom } from './orbit/saturn';
import { heavens, nursery } from './orbit/nursery';
import { ocean } from './orbit/ocean';
import { navigation, crossings } from './orbit/navigation';
import { SCENIC_LOOP } from './orbit/journey';

export function addSpaceScenery(scene: T.Scene, quality: Quality) {
  scene.background = new T.Color(0x02030a);
  scene.fog = null;
  const set = stage(scene, quality);
  const sky = heavens(set),
    dock = observatory(set),
    earth = earthAndMoon(set);
  const moon = basin(set),
    rocks = cathedral(set),
    saturn = kingdom(set),
    ice = iceField(set);
  const nebula = nursery(set),
    galaxies = ocean(set);
  const beacons = navigation(set), transit = crossings(set);
  const sun = scene.children.find((o) => o instanceof T.DirectionalLight) as T.DirectionalLight;
  const fill = scene.children.find((o) => o instanceof T.HemisphereLight) as T.HemisphereLight;
  fill.color.set(0xbfd9ff);
  fill.groundColor.set(0x736794);
  fill.intensity = 1.49;
  const amber = new T.Color(0xffc48d),
    pearl = new T.Color(0xe4eeff);
  const focus = new T.Vector3();
  return {
    ready: Promise.all(set.pending).then(() => set.maps),
    view(
      camera: T.PerspectiveCamera,
      bike: T.Group,
      elapsed: number,
      post: number,
      qualified: boolean,
      quiet: boolean,
      arcade = false,
    ) {
      const time = (elapsed % SCENIC_LOOP) + post;
      const home = qualified && post > 0;
      const aspect = camera.aspect;
      const orbit = post === 0 && time > 310 ? time - SCENIC_LOOP : time;
      set.root.position.copy(camera.position);
      set.root.quaternion.copy(camera.quaternion);
      set.clock.value = quiet ? 0 : orbit;
      sky(time, home ? 1 - ease(post, 0, 4) : 1);
      dock(orbit, aspect);
      earth(orbit, aspect, home);
      moon(time);
      rocks(time, aspect, quiet);
      saturn(time, aspect);
      ice(time);
      nebula(time, aspect);
      galaxies(time, aspect, home);
      transit(time, aspect, quiet);
      beacons(time, aspect, arcade && post === 0);
      const warm = ease(time, 4, 14) * (1 - ease(time, 30, 46)) + ease(time, 78, 101) * (1 - ease(time, 169, 187));
      sun.color.copy(pearl).lerp(amber, warm);
      sun.position.set(-350, 260, 125);
      sun.intensity = 2.12 + 0.89 * warm;
      bike.visible = !home || post < 3.65;
      if (home) {
        const flight = ease(post, 0, 3.8);
        const depth = 24 + flight * 320;
        focus
          .set(0, (0.12 * depth) / Math.sqrt(3) - 3, -depth)
          .applyQuaternion(camera.quaternion)
          .add(camera.position);
        bike.position.lerp(focus, flight);
      }
    },
    dispose() {
      set.maps.forEach((map) => map.dispose());
    },
  };
}
