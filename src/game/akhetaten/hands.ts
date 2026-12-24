import * as T from 'three';

// Reliefs at Amarna show the fingers individually even at a very small scale.
// Model the hand as one continuous surface, from the narrowing of the ray
// through the heel of the palm and the webs to the pads of the fingertips.
const V = T.Vector3;

// One Catmull-Clark pass on a closed cage. This leaves the two poses small
// enough to share between all the rays, including the near hand.
function smooth(points: T.Vector3[], faces: number[][], closeUp: boolean) {
  const positions: number[] = [], indices: number[] = [];
  function add(p: T.Vector3) {
    positions.push(p.x * .001, p.y * .001, p.z * .001);
    return positions.length / 3 - 1;
  }
  const centers = faces.map(f => f.reduce((p, i) => p.add(points[i]), new V()).divideScalar(f.length));
  const edges = new Map<number, number>();
  const sums = points.map(() => new V());
  const degree = points.map(() => 0);
  const key = (i: number, j: number) => i * points.length + j;
  faces.forEach((face, f) => {
    face.forEach((i, k) => {
      const j = face[(k + 1) % face.length];
      if (closeUp) edges.set(key(i, j), f);
      sums[i].add(points[j]).add(centers[f]);
      degree[i]++;
    });
  });
  points.forEach((p, i) => {
    const n = degree[i];
    add(sums[i].divideScalar(n * n).addScaledVector(p, 1 - 2 / n));
  });
  const splits = new Map<number, number>();
  faces.forEach((face, f) => {
    // At a distance the smoothed cage suffices, without edge subdivision.
    if (!closeUp && face.length === 4) {
      indices.push(face[0], face[1], face[2], face[0], face[2], face[3]);
      return;
    }
    const middle = add(centers[f]);
    if (!closeUp) {
      face.forEach((i, k) => indices.push(i, face[(k + 1) % face.length], middle));
      return;
    }
    const ring = face.map((i, k) => {
      const j = face[(k + 1) % face.length];
      const other = key(j, i);
      if (splits.has(other)) return splits.get(other)!;
      const m = add(new V().addVectors(points[i], points[j]).add(centers[f]).add(centers[edges.get(other)!]).multiplyScalar(.25));
      splits.set(key(i, j), m);
      return m;
    });
    face.forEach((i, k) => {
      const a = ring[k], b = ring[(k + ring.length - 1) % ring.length];
      indices.push(i, a, middle, i, middle, b);
    });
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Coordinates in thousandths of the wrist-to-middle-fingertip distance.
// Wrist at origin, palm faces +Z, fingers point down, thumb to the right.
type Section = [x: number, y: number, z: number, halfWidth: number, halfDepth: number];

// Bake the ambient shadow between fingers. A handful of spheres inside
// each digit approximate the solid angle it covers above the surface.
function occlude(geo: T.BufferGeometry, samples: Section[]) {
  const p = geo.getAttribute('position'), n = geo.getAttribute('normal');
  const light = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000, y = p.getY(i) * 1000, z = p.getZ(i) * 1000;
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    let shadow = 0;
    for (const sample of samples) {
      const dx = sample[0] - x, dy = sample[1] - y, dz = sample[2] - z;
      const projection = nx * dx + ny * dy + nz * dz;
      if (projection <= 0) continue;
      const d2 = dx * dx + dy * dy + dz * dz + 500;
      shadow += projection * sample[3] * sample[4] / (d2 * Math.sqrt(d2));
    }
    light[i] = 1 / (1 + shadow * .68);
  }
  geo.setAttribute('ambient', new T.BufferAttribute(light, 1));
}

function sculpt(holding: boolean, closeUp: boolean) {
  const points: T.Vector3[] = [], faces: number[][] = [];
  const samples: Section[] = [];
  const add = (p: T.Vector3) => points.push(p) - 1;
  const join = (a: number[], b: number[], thumbBase = false) => {
    a.forEach((i, k) => {
      if (thumbBase && (k === 7 || k === 8)) return;
      const next = (k + 1) % a.length;
      faces.push([i, b[k], b[next], a[next]]);
    });
  };
  // Rows from wrist to knuckles. The outer two columns fold around the
  // sides. The knuckle line arches, dropping away at the little finger.
  const palm = [
    // Y, left, right, center Z, thickness radius, thenar pad, arch factor
    [  78, -61,  61,   0, 57,  0, 0],
    [   4,-116, 116,   0, 85,  0, 0],
    [ -48,-130, 131,  -1, 86,  4, 0],
    [-105,-142, 148,  -5, 85, 31, 0],
    [-183,-168, 188,  -9, 77, 65, 0],
    [-270,-187, 211, -13, 69, 68, 0],
    [-378,-198, 201, -12, 57, 42, .3],
    [-421,-207, 183,  -7, 61,  4, .6],
    [-471,-213, 178,  -1, 72,  0, .8],
    [-521,-213, 175,   2, 55,  0, 1],
  ].map(([y, left, right, cz, depth, thenar, arch], row) =>
    Array.from({ length: 20 }, (_, i) => {
      if (row === 5 && i === 8) return -1; // Interior of the thumb opening
      const j = i < 10 ? i : 18 - i;
      const t = (j - 4) / 4;
      const x = (left + right) / 2 + (right - left) / 2 * t;
      const u = Math.max(-1, Math.min(1, t));
      const dy = arch * (36 * u * u - 25 * u - 8);
      if (i === 9 || i === 19) return add(new V(i === 9 ? right + 9 : left - 9, y + dy, cz + arch * 27));
      const pad = thenar * (Math.exp(-12 * (t - .57) ** 2) + .58 * Math.exp(-13 * (t + .72) ** 2));
      const r = depth * (1 - .41 * Math.pow(t, 6)) - (row >= 8 && !(i % 2) ? 15 : 0);
      return add(new V(x, y + dy, cz + arch * 28 * t * t + (i < 9 ? r + pad : -r)));
    }));
  faces.push(palm[0]);
  for (let i = 1; i < palm.length; i++) join(palm[i - 1], palm[i], i === 5 || i === 6);

  // Transport the cross-section down each digit. Radii at joints, tendons
  // and pads are controlled separately so a bent finger retains its volume.
  function finger(base: number[], path: Section[], thumb = false) {
    samples.push(path[0], path[2], path[4], path[6], path[8]);
    const start = base.reduce((v, i) => v.add(points[i]), new V()).divideScalar(8);
    const centers = path.map(([x, y, z]) => new V(x, y, z));
    const across = thumb ? new V(0, 1, 0) : new V(1, 0, 0);
    let ring = base;
    path.forEach(([, , , width, depth], k) => {
      const tangent = new V().subVectors(centers[k + 1] ?? centers[k], centers[k - 1] ?? start).normalize();
      across.addScaledVector(tangent, -across.dot(tangent)).normalize();
      const out = new V().crossVectors(tangent, across);
      const next = Array.from({ length: 8 }, (_, j) => {
        const angle = (j - 1) * Math.PI / 4;
        const p = centers[k].clone().addScaledVector(across, Math.sin(angle) * width).addScaledVector(out, Math.cos(angle) * depth);
        return add(p);
      });
      join(ring, next);
      ring = next;
    });
    faces.push(ring.reverse());
  }
  const edge = palm[9];
  const webs = [edge[19], ...[2, 4, 6].map(j =>
    add(new V().lerpVectors(points[edge[j]], points[edge[18 - j]], .5).add(new V(0, -23, 0)))), edge[9]];
  const base = (f: number) => [2*f, 2*f+1, 2*f+2, -1, 16-2*f, 17-2*f, 18-2*f, -1]
    .map((i, j) => i === -1 ? webs[j === 3 ? f + 1 : f] : edge[i]);

  // A subtle stagger and inward curl keep the fingertips from reading as a fan.
  finger(base(0), holding ? [
    [-175,-513,  37,44,45], [-190,-575,  61,39,39], [-203,-623,  88,37,35],
    [-208,-644, 105,40,38], [-213,-666, 128,36,35], [-222,-706, 177,33,32],
    [-225,-723, 199,34,33], [-227,-737, 217,31,30], [-228,-755, 245,30,30],
    [-226,-765, 265,25,24], [-225,-770, 275,11,11],
  ] : [
    [-173,-514,  35,44,45], [-183,-570,  51,39,39], [-194,-627,  75,37,35],
    [-200,-652,  91,40,38], [-203,-673, 106,36,35], [-211,-718, 145,33,32],
    [-213,-738, 163,34,33], [-214,-755, 179,31,30], [-214,-783, 206,30,30],
    [-213,-800, 222,25,24], [-212,-808, 229,11,11],
  ]);
  finger(base(1), holding ? [
    [-75,-552, 11,48,49], [-89,-623, 35,44,44], [-101,-694, 64,41,40],
    [-106,-721, 80,45,43], [-111,-744,101,43,41], [-121,-792,157,35,36],
    [-125,-814,188,38,37], [-126,-826,209,35,34], [-126,-844,247,34,34],
    [-124,-854,267,28,26], [-123,-859,277,12,12],
  ] : [
    [-72,-555,  7,48,49], [-80,-628, 20,44,44], [-90,-697, 38,41,40],
    [-94,-728, 49,45,43], [-97,-751, 61,43,41], [-104,-807, 99,35,36],
    [-106,-837,124,38,37], [-106,-857,140,35,34], [-103,-892,174,34,34],
    [-100,-911,197,28,26], [-99,-922,210,12,12],
  ]);
  finger(base(2), holding ? [
    [32,-565,  6,50,51], [29,-652, 14,47,45], [26,-733, 31,43,42],
    [20,-760, 42,47,46], [16,-787, 60,46,43], [ 8,-849,115,37,38],
    [ 4,-871,137,40,39], [ 2,-884,160,37,36], [ 0,-905,209,36,35],
    [ 0,-914,234,30,28], [ 1,-918,245,13,13],
  ] : [
    [32,-565,  0,50,51], [29,-652,  1,47,45], [26,-738, 11,43,42],
    [24,-766, 18,47,46], [23,-791, 28,46,43], [18,-863, 60,37,38],
    [15,-893, 78,40,39], [13,-918, 90,37,36], [11,-959,117,36,35],
    [10,-986,136,30,28], [10,-999,146,13,13],
  ]);
  // The index pad curls through the loop while the thumb presses the crown.
  finger(base(3), holding ? [
    [132,-562, 40,49,49], [124,-631, 70,44,44], [123,-683,100,41,41],
    [125,-717,124,46,44], [131,-742,150,43,41], [147,-775,211,37,37],
    [156,-783,240,39,38], [161,-784,264,37,35], [169,-778,294,35,34],
    [173,-769,319,28,26], [176,-761,331,13,12],
  ] : [
    [140,-560, 15,47,50], [155,-632, 22,43,43], [168,-697, 35,41,41],
    [174,-726, 45,45,44], [178,-752, 55,43,41], [187,-810, 85,36,37],
    [191,-840,101,39,38], [194,-862,115,36,36], [197,-903,145,35,34],
    [198,-928,164,29,26], [199,-942,175,12,12],
  ]);
  const thumb = [palm[6][7], palm[5][7], palm[4][7], palm[4][8],
    palm[4][9], palm[5][9], palm[6][9], palm[6][8]];
  finger(thumb, holding ? [
    [211,-323,121,90,81], [248,-378,169,74,65], [281,-437,217,62,57],
    [292,-465,242,65,60], [292,-498,265,56,52], [281,-565,303,50,47],
    [274,-601,320,54,50], [259,-632,333,49,46], [208,-677,345,48,45],
    [169,-699,348,40,39], [147,-706,345,19,17],
  ] : [
    [221,-307, 90,85,78], [256,-353,116,72,65], [277,-406,136,60,55],
    [286,-436,142,63,59], [290,-460,145,56,52], [292,-526,149,50,47],
    [290,-556,151,53,50], [288,-581,155,49,46], [281,-620,165,47,44],
    [274,-650,175,38,35], [266,-665,182,19,17],
  ], true);
  if (holding) samples.push([165, -726, 310, 29, 28]);
  const geometry = smooth(points, faces, closeUp);
  occlude(geometry, samples);
  return geometry;
}

function ankh(closeUp: boolean) {
  // Continuous flaring shank, crosspiece and drop-shaped loop.
  const outline = new T.Shape();
  outline.moveTo(0, 0);
  outline.bezierCurveTo(.18, 0, .165, -.18, .046, -.356);
  outline.lineTo(.255, -.343);
  outline.lineTo(.255, -.415);
  outline.lineTo(.032, -.404);
  outline.lineTo(.053, -.93);
  outline.lineTo(-.053, -.93);
  outline.lineTo(-.032, -.404);
  outline.lineTo(-.255, -.415);
  outline.lineTo(-.255, -.343);
  outline.lineTo(-.046, -.356);
  outline.bezierCurveTo(-.165, -.18, -.18, 0, 0, 0);
  const hole = new T.Path();
  hole.moveTo(0, -.047);
  hole.bezierCurveTo(-.107, -.047, -.105, -.169, 0, -.323);
  hole.bezierCurveTo(.105, -.169, .107, -.047, 0, -.047);
  outline.holes.push(hole);
  return new T.ExtrudeGeometry(outline, { depth: .035, bevelSegments: closeUp ? 3 : 1, bevelSize: .009,
    bevelThickness: .012, curveSegments: closeUp ? 14 : 8 }).translate(0, 0, -.0175);
}

// The small, backlit forms must keep their relief against the bright sky.
// View-relative key, reflected horizon and rim avoid an environment map.
function solarGold(metal: boolean) {
  return new T.ShaderMaterial({
    defines: metal ? { METAL: 1 } : {},
    uniforms: { radiance: {value:0} },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vEye;
      varying vec3 local;
      #ifndef METAL
        attribute float ambient;
        varying float light;
      #endif
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vN = normalMatrix * normal;
        vEye = -mv.xyz;
        local = position;
        #ifndef METAL
          light = ambient;
        #endif
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vN;
      varying vec3 vEye;
      varying vec3 local;
      #ifdef METAL
        uniform float radiance;
      #else
        varying float light;
      #endif
      void main() {
        vec3 n = normalize(vN), v = normalize(vEye);
        float grazing = 1. - max(dot(n, v), 0.);
        vec3 r = reflect(-v, n);
        float sky = r.y + r.x * .27;
        #ifdef METAL
          // A shallow crown on the front catches a travelling reflection.
          float plane = abs(n.z);
          sky += plane * (local.y * .68 + .26 + local.x * .58);
          vec3 color = mix(vec3(.26,.061,.003), vec3(1.37,.48,.034), smoothstep(-.27,.14, sky));
          color += vec3(2.6,1.6,.38) * (smoothstep(.54,.77,sky) + .58 * (1.-smoothstep(.03,.16,abs(sky+.6))));
          color += vec3(1.47,.74,.13) * (1.-smoothstep(.0,.08,abs(sky-.13)));
          color += vec3(1.4,.74,.18) * grazing * grazing;
          color *= .46 + .54 * smoothstep(.01,.12,-local.y);
          color += vec3(2.6,1.05,.21)*radiance;
        #else
          float key = dot(n, vec3(-.82,.52,.24)) * .5 + .5;
          vec3 color = mix(vec3(.23,.058,.015), vec3(1.87,.88,.25), key * key);
          color += vec3(.36,.19,.075) * smoothstep(.28,.91, sky);
          color *= mix(vec3(1.12,1.09,1.02),vec3(.45,.34,.31),smoothstep(.18,.86,-local.y));
          color += vec3(.32,.095,.026) * smoothstep(.16,.88,-n.y);
          color += vec3(1.47,1.08,.38) * grazing * grazing * (.72 + .28 * n.y);
          color *= vec3(mix(.22,1.,light), light, light);
          color += vec3(1.37,.79,.25) * smoothstep(-.13,.08,local.y);
        #endif
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Reuse the two poses via Group.clone(). Mirror across X for the opposite hand. */
export function createHand(holding: boolean, closeUp = true): T.Group {
  const group = new T.Group();
  // Turn the hand into the narrow Amarna profile. Keep the ankh in the
  // picture plane, rotating only its attachment at the pinching fingers.
  const hand = new T.Mesh(sculpt(holding, closeUp), solarGold(false));
  hand.rotation.y = holding ? 1.37 : 1.42;
  group.add(hand);
  if (holding) {
    const pendant = new T.Mesh(ankh(closeUp), solarGold(true));
    pendant.position.set(.165, -.7, .31).applyQuaternion(hand.quaternion);
    group.add(pendant);
  }
  return group;
}
