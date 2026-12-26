import * as T from 'three';
import { Workshop, tau, sin, cos, instancePool, smooth, type Art } from './craft';
import type { Quality } from '../world';
import { chapterAt, JOURNEY_LENGTH, routeX, routeY, type FlowState } from '../kaleidoscope';
import { arcade, bay, floor, spans, dome, pillar, entrance, radialGlass, seedPetal } from './modules';

export function palace(scene: T.Scene, quality: Quality, art: Art) {
  const compact = quality !== 'high',
    low = quality === 'low';
  const reach = low ? 224 : compact ? 290 : 395;
  const mat = new T.MeshBasicMaterial({
    map: art.atlas,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.36,
    toneMapped: false,
  });
  // Shift the colour of the foil with viewing angle. The same calculation
  // is expressed as nodes in cinematic.ts for the WebGPU renderer.
  const clock = { value: 0 };
  mat.name = 'palace-enamel';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.palaceTime = clock;
    shader.vertexShader =
      'varying vec3 sight;\n' +
      shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n sight=mvPosition.xyz;');
    shader.fragmentShader =
      'varying vec3 sight; uniform float palaceTime;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      vec3 v=normalize(sight);
      float a=8.*abs(v.x)+4.*v.y+palaceTime*.28;
      vec3 prism=.92+.29*sin(vec3(a)+vec3(0.,2.1,4.2));
      float flash=pow(.5+.5*sin(a*2.7+vMapUv.x*47.+vMapUv.y*19.),6.);
      diffuseColor.rgb*=prism+flash*.57;`
      );
  };
  const pools: ReturnType<typeof instancePool>[] = [];
  function pool(name: string, g: T.BufferGeometry, capacity = 32, m: T.Material = mat) {
    const p = instancePool(scene, name, g, m, capacity);
    pools.push(p);
    return p;
  }
  const gates = spans.map((_, i) => pool('palace-arch-' + i, arcade(i, compact, true)));
  const galleries = spans.map((_, i) => pool('palace-gallery-' + i, arcade(i, compact, false)));
  const facade = pool('palace-gatehouse', entrance());
  const gem = pool(
    'kaleidoscope-lanterns',
    new T.OctahedronGeometry(1),
    512,
    new T.MeshPhongMaterial({ flatShading: true, shininess: 48, specular: 0xffffff })
  );
  const leaf = pool(
    'crystal-blossom',
    seedPetal(10, compact),
    900,
    new T.MeshBasicMaterial({
      map: art.atlas,
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.87,
      toneMapped: false,
    })
  );
  leaf.batch.material.forceSinglePass = true;
  const feather = pool('peacock-fans', seedPetal(9, compact), 360);
  const gold = new T.MeshBasicMaterial({ color: 0xffdd85, side: T.DoubleSide, toneMapped: false });
  const frame = pool('kaleidoscope-frames', new T.TorusGeometry(1, 0.018, 4, compact ? 40 : 60), 256, gold);
  const pad = new Workshop();
  pad.patch(0, 20, 3, 0xa7fbec, (u, v) => [v * cos(u * tau), -0.12 * sin(Math.PI * v), v * sin(u * tau)]);
  pad.turn(
    0,
    0,
    0,
    [
      [0, 1.04, 5],
      [0.025, 1, 5],
      [0.035, 0.97, 5],
    ],
    24
  );
  const leaves = pool('water-lily-pads', pad.finish(), 128);
  const tower = new Workshop();
  pillar(tower, 0, 0, 24, 3, 4, 10);
  dome(tower, 0, 24, 0, 6, 7, true);
  const towers = pool('hanging-minarets', tower.finish(), 96);
  const halo = new Workshop();
  halo.patch(11, 1, 1, 0xffffff, (u, v) => [u - 0.5, 0.5 - v, 0]);
  const lights = pool(
    'palace-candlelight',
    halo.finish(),
    512,
    new T.MeshBasicMaterial({
      map: art.atlas,
      blending: T.AdditiveBlending,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    })
  );
  lights.batch.material.forceSinglePass = true;
  function glass(name: string, inner: number, cut: number) {
    const mesh = radialGlass(art.ornament, inner, 1, cut, 1, 0.054, compact ? 96 : 160);
    return pool(name, mesh.geometry, 96, mesh.material);
  }
  const rose = glass('clerestory', 0, 0),
    wheel = glass('rose-passages', 0.26, 0.195);
  const cage = pool(
    'armillary',
    new T.IcosahedronGeometry(1, 0),
    96,
    new T.MeshBasicMaterial({ color: 0xffcb76, wireframe: true })
  );
  const rays = pool(
    'cathedral-rays',
    halo.finish(),
    96,
    new T.MeshBasicMaterial({
      map: art.atlas,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    })
  );
  const projection = pool(
    'projected-tracery',
    new T.PlaneGeometry(),
    32,
    new T.MeshBasicMaterial({
      map: art.ornament,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: 0.32,
      side: T.DoubleSide,
      toneMapped: false,
    })
  );
  projection.batch.material.forceSinglePass = true;
  const beamColours = [0xff4279, 0x596cff, 0xffac43, 0x33cbd9];

  // Continuous water ribbon with a changing angle of incidence along the route.
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const strips = 80;
  for (let i = 0; i <= strips; i++) {
    positions.push(0, 0, 0, 0, 0, 0);
    uv.push(-42, i * 6, 42, i * 6);
    const j = i * 2;
    if (i < strips) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  }
  const geo = new T.BufferGeometry();
  const pos = new T.Float32BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 p;
      void main(){p=vec2(uv.x,position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;uniform float time;
      void main(){
        float wave=sin(p.y*2.6+sin(p.x*.8+time*.6)+sin(p.y*.35+p.x*.2+time*.4));
        float lace=abs(abs(p.x)-5.4+.22*cos(p.y*.68));
        float rim=1.-smoothstep(.0,.13+fwidth(p.x),lace);
        vec3 col=mix(vec3(.006,.021,.058),vec3(.025,.19,.24),.27+.086*wave);
        gl_FragColor=vec4(mix(col,vec3(.87,.64,.28),rim*.5),.44);
        #include <colorspace_fragment>
      }`,
  });
  water.forceSinglePass = true;
  const poolSurface = new T.Mesh(geo, water);
  poolSurface.name = 'kaleidoscope-liquid-glass';
  poolSurface.renderOrder = -2;
  poolSurface.frustumCulled = false;
  scene.add(poolSurface);
  const blues = [0x76ebff, 0xab89ff, 0xf09fca, 0xffe9cf];
  const white = 0xffffff,
    lit = new T.Color();
  return function update(d: number, time: number, flow: FlowState, reduced: boolean) {
    const timed = flow.bloom !== undefined;
    const t = reduced ? 0 : time,
      charge = timed ? flow.resonance : flow.charge / 30;
    const offset = Math.floor(d / 6) * 6 - 36;
    clock.value = water.uniforms.time.value = t;
    for (let i = 0; i <= strips; i++) {
      const s = offset + i * 6,
        x = routeX(s);
      const phase = ((s % JOURNEY_LENGTH) + JOURNEY_LENGTH) % JOURNEY_LENGTH;
      const fall = 32 * smooth(phase, 1660, 1710) * (1 - smooth(phase, 2710, 2875));
      const y = routeY(s) + floor - fall;
      pos.setXYZ(2 * i, x - 42, y, 110 - s);
      pos.setXYZ(2 * i + 1, x + 42, y, 110 - s);
    }
    pos.needsUpdate = true;
    const end = Math.floor(d / JOURNEY_LENGTH) * JOURNEY_LENGTH + 1700;
    const start = !timed && d % JOURNEY_LENGTH > 2490 ? Math.ceil((end + JOURNEY_LENGTH - 1700 - offset) / 6) : 0;
    geo.setDrawRange(start * 6, 6 * (start ? strips - start : Math.max(0, Math.min(strips, Math.floor((end - offset) / 6)))));
    poolSurface.visible = (start > 0 || offset < end) && (!timed || d < 1750);
    // Each lap reuses the same templates at continuous world coordinates.
    const lap = Math.floor(d / JOURNEY_LENGTH);
    for (let l = Math.max(0, lap - 1); l <= lap + (timed ? 0 : 1); l++) {
      if (timed && l > 0) break;
      for (let i = 0; i <= 79; i++) {
        const s = l * JOURNEY_LENGTH + i * bay,
          ahead = s - d;
        if (ahead < -42 || (ahead > reach && i !== 15)) continue;
        const ch = chapterAt(i * bay + 0.01);
        const x = routeX(s),
          y = routeY(s),
          z = 110 - s;
        const yaw = -Math.atan2(routeX(s + bay) - x, bay),
          pitch = Math.atan2(routeY(s + bay) - y, bay);
        const length = Math.hypot(bay, routeX(s + bay) - x, routeY(s + bay) - y) / bay;
        const ripple = reduced
          ? 0
          : Math.exp(-(((ahead - 61 * (time - flow.ripple)) / 32) ** 2)) * Math.max(0, 1 - (time - flow.ripple) / 6);
        const lum = (0.74 + 0.16 * charge + ripple * 0.48) * (ch === 3 ? 0.46 : 1) * (0.89 + 0.11 * cos(i * 1.7));
        const tint = ripple > 0.01 ? lit.setRGB(1 - ripple * 0.69, 1 - ripple * 0.29, 1).getHex() : white;
        if (i === 15) facade.put(x, y, z, 1, tint, lum * 1.6, 0, yaw);
        if (ahead > reach) continue;
        const half = spans[ch];
        if (ch < 4 || (i % 3 === 0 && i < 78))
          galleries[ch].put(x, y, z, 1, tint, lum, ch === 4 && i % 2 ? Math.PI : 0, yaw, pitch, 1, length);
        if (ch === 4 && i % 6 === 0 && i < 78) galleries[ch].put(x, y + 51, z, 1.48, 0xb7b8ff, 0.53, Math.PI, yaw, -0.19);
        if (ch === 1 || ch === 2 || ch === 3 || (ch === 0 ? i >= 8 && i % 2 === 0 : i % 4 === 0)) {
          gates[ch].put(x, y, z, 1, tint, lum, 0, yaw);
        }
        if ((ch === 1 || ch === 2) && i % 5 === 3) {
          // A hanging crown of glass. Successive tiers come into alignment
          // as effort settles, revealing a second star of small pendants.
          for (let j = 0; j < 12; j++) {
            const a = (j * tau) / 12 + t * 0.095,
              radius = 5 + 0.6 * sin(i);
            const bx = x + radius * cos(a),
              bz = z + radius * sin(a);
            const by = y + 10.5 + cos(a * 3) * (1 - charge * 0.84);
            gem.put(bx, by, bz, 0.59, 0xffe6bc, 1.2, 0, a, 0, 1.86, 0.59);
            if (charge > 0.01)
              gem.put(x + cos(a) * 3, y + 10.6, bz, 0.45 * charge, 0x77deff, 1.5, 0, -a, 0, charge * 1.6, 0.45 * charge);
            gem.put(bx, by + 5, bz, 0.048, 0xffde81, 1, 0, 0, 0, 5, 0.048);
            lights.put(bx, by, bz, 4, 0xffdaa4, 0.15);
          }
          frame.put(x, y + 11, z, 5 + 0.6 * sin(i), white, 1.25, 0, yaw, Math.PI / 2);
        }
        // Grow the small ornaments smoothly out of the mist. The large
        // stained glass wheels stay visible back to the full fog distance.
        const emerge = 1 - smooth(ahead, 155, low ? 218 : 240);
        if (ahead > 240 && ch !== 3) continue;
        for (const sign of [-1, 1]) {
          const X = x + sign * half;
          if (ch === 0) {
            if (i % 3 === 0)
              towers.put(
                x + sign * (63 + 9 * cos(i)),
                y - 13 - 63 * (1 - emerge),
                z,
                1.3 + 0.38 * sin(i * 7),
                0xb299dc,
                0.59
              );
            if (i % 2 !== 0) towers.put(x + sign * 104, y - 29 - 83 * (1 - emerge), z, 2.4 + 0.67 * cos(i), 0x6b91b6, 0.65);
            for (let k = 0; k < 3; k++) {
              const seed = i * 17 + k * 11 + sign,
                size = (1.6 + (1 + sin(seed)) * 1.65) * emerge;
              const fx = routeX(s + k * 8) + sign * (8 + 4.5 * k + 2.3 * sin(seed)),
                fy = routeY(s + k * 8) - 6.86,
                fz = z - k * 8;
              leaves.put(fx, fy, fz, size * 0.93, 0x6bb2af, 0.64, 0, seed, 0, 1, size * 0.91);
              const colour = blues[(i + k + (sign + 1)) % 4];
              const petals = low ? 7 : compact ? 10 : 12;
              const unfold = smooth(ahead, 0, 100);
              for (let j = 0; j < petals; j++) {
                const b = (tau * j) / petals,
                  spread = 0.42 + 0.47 * (1 - unfold) + 0.27 * (j % 2) + 0.09 * sin(t * 0.4 + seed) + 0.12 * charge;
                leaf.put(fx, fy, fz, size * (j % 2 ? 0.87 : 1.13), colour, 0.86, 0, b, spread);
              }
              gem.put(fx, fy + size * 0.28, fz, size * 0.23, 0xffdf83, 2);
              lights.put(fx, fy + size * 0.5, fz + 1, size * 2.3, colour, 0.08);
              if (k === 2) gem.put(fx + sign * 4, fy + 3, fz, 1, colour, 1.1, 0.22 * sign, seed, 0, 6, 1);
            }
          }
          if ((ch === 1 || (ch === 0 && i >= 6) || ch === 2) && i % 3 !== 1) {
            const bx = x + sign * (ch === 0 ? 14 : half - 2.7),
              by = y + (ch === 0 ? 1 : 4 + 2 * sin(i)),
              bz = z - 5;
            const colour = ch === 0 ? blues[i % 4] : ch === 1 ? 0xffebcc : 0xffbd4a;
            gem.put(bx, by, bz, 0.67, colour, 0.76, 0, t * 0.14, 0, 1.8, 0.67);
            gem.put(bx, by + 6, bz, 0.046, colour, 1, 0, 0, 0, 5, 0.046);
            frame.put(bx, by, bz, 1.43, 0xffe6c6, 1.22, 0, yaw, 0, 2.4, 1.4);
            lights.put(bx, by, bz + 1, 6, colour, 0.13);
            lights.put(bx, by, bz + 1, 1.65, colour, 0.32);
          }
          if (ch === 2 && i % 3 !== 2) {
            const fx = X - sign * 1.2,
              fy = y - 5,
              fz = z - 12;
            const open = 0.63 + 0.42 * smooth(120 - ahead, 0, 98) + 0.1 * charge;
            const count = low ? 9 : compact ? 13 : 15;
            for (let j = 0; j < count; j++) {
              const a = (j / (count - 1) - 0.5) * 2 * open;
              feather.put(
                fx,
                fy,
                fz + 0.16 * j,
                4.45,
                white,
                0.66 + 0.24 * sin(a * 7 + t * 0.4),
                a - sign * 0.22,
                -sign * 1.04,
                0,
                (j % 2 ? 13 : 16) + 1.4 * cos(a * 3),
                3.7
              );
            }
            gem.put(fx, fy + 1, fz + 2, 1.45, 0x11a5da);
          }
          if (ch === 3) {
            const wx = X + sign * 1.3,
              wz = z - 14;
            for (const Y of [7, 33]) rose.put(wx, y + Y, wz, 12.2, white, 1.18, 0, -sign * 1.44);
            if (i % 3 === 0 || ahead > 187) continue;
            projection.put(
              x - sign * (8 + 3 * sin(t * 0.17 + i)),
              y - 6.75,
              wz,
              17,
              white,
              0.71,
              t * 0.046,
              yaw,
              -Math.PI / 2,
              24,
              1
            );
            const c = beamColours[(i + (sign + 1)) % 4];
            rays.put(wx - sign * 14, y + 11, wz, 10, c, 0.09, sign * -0.88, 0, 0, 87, 1);
            rays.put(wx - sign * 13, y + 11, wz, 2, c, 0.08, sign * -0.88, 0, 0, 87, 1);
            lights.put(wx - sign * 8, y + 5, wz, 21, c, 0.025);
          }
          if (ch === 4) {
            const far = sign * (47 + 15 * sin(i) + 95 * (1 - emerge));
            towers.put(x + far, y + 24 + 11 * cos(i), z, 1.2, 0xa9d7ff, 1, Math.PI);
            towers.put(x + far * 1.6, y - 51 + 14 * sin(i), z - 13, 1.5, 0xffdaa1);
            if (i % 2 || ahead > 217) continue;
            const a = t * 0.055 + 0.5 * i;
            for (let j = 0; j < 3; j++)
              cage.put(
                x + sign * (12 + 42 * (1 - emerge)),
                y + 4 * cos(i),
                z,
                6 - j * 1.64,
                j === 1 ? 0x3cdcff : white,
                1.3,
                a,
                sign * a * (j + 1),
                0.6 * j
              );
            gem.put(x + sign * (12 + 42 * (1 - emerge)), y + 4 * cos(i), z, 2.65, 0xaf55ff, 1, a, a);
            lights.put(x + sign * (12 + 42 * (1 - emerge)), y + 4 * cos(i), z + 2, 14, 0xcb86ff, 0.13);
          }
        }
        if (ch === 3 && i % 5 === 2) {
          wheel.put(x, y, z, 32, white, 1.26, t * 0.023, yaw);
          for (let j = 0; j < 3; j++)
            frame.put(
              x,
              y,
              z + 5.5 + j * 2.4,
              8.5 + j * 3.1,
              0xffcb70,
              1.1,
              t * 0.08 + j,
              yaw + 0.15 * sin(t * 0.17 + j),
              0.16 * j
            );
        }
      }
    }
    pools.forEach((p) => p.flush());
  };
}
