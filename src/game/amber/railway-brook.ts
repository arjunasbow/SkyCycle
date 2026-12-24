// The brook descends to the west below the viaduct. The last column is dx/du.
// Keep this independent of Three: the terrain grader and vegetation pass use it.
const points = [
  [1600, -23, 1.8], [1630, 40, 2.3], [1660, 98, 1.3], [1692, 140, 1.5],
  [1714, 176, 1.25], [1750, 196, .36], [1810, 210, .16], [1841, 224, 1.25],
  [1867, 274, 1.45], [1908, 320, 1.4], [1929, 365, 2.1], [1960, 420, 1.16],
  [1995, 463, 1.5],
];

export function brook(u: number) {
  let i = 0;
  while (i < points.length - 2 && u > points[i + 1][0]) i++;
  const [a, x0, g0] = points[i], [b, x1, g1] = points[i + 1];
  const t = (u - a) / (b - a), h = 1 - t;
  const x = h * h * (1 + 2 * t) * x0 + t * t * (1 + 2 * h) * x1 +
    (b - a) * h * t * (h * g0 - t * g1);
  const y = Math.max(0, .08 + .0105 * (u - 1616)) + .07 * Math.max(u - 1955, 0);
  const half = (9.5 + 1.4 * Math.sin(u * .14) + .75 * Math.cos(u * .27)) * Math.hypot(1, g0 * h + g1 * t);
  return { x, y, half };
}

export function inBrook(x: number, u: number) {
  if (u < 1610 || u > 1980) return false;
  const b = brook(u);
  return Math.abs(x - b.x) < b.half * 1.35;
}

export function carveBrook(x: number, u: number, h: number) {
  if (u < 1610 || u > 1980 || x < -50 || x > 505) return h;
  const b = brook(u);
  const d = Math.abs(x - b.x) / b.half;
  const fade = Math.max(0, Math.min(1, (2.05 - d) / .95, (u - 1610) / 9, (1980 - u) / 18));
  return h + (Math.min(h, b.y - 1.9) - h) * fade * fade * (3 - 2 * fade);
}
