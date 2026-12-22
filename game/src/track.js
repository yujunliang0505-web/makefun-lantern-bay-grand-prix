// Lantern Bay circuit: a closed Catmull-Rom loop around a dusk harbour.
// Everything the race needs from geometry lives here: sampled centreline,
// tangents, normals, arc length, nearest-point lookup and the seeded
// scenery (lanterns, pines, beach houses) that dresses the bay.

export const ROAD_HALF = 96;          // half the asphalt width, world units
export const WALL = ROAD_HALF + 74;   // tyre wall distance from centreline
export const LAPS = 3;

// Control points, counter-clockwise from the harbour straight. The start
// line sits on the southern straight so the grid faces the sunrise.
const CONTROL = [
  [-820, 470], [-430, 610], [120, 640], [640, 560], [940, 300],
  [960, -40], [760, -330], [420, -400], [470, -680], [120, -830],
  [-300, -790], [-600, -560], [-520, -250], [-850, -60], [-990, 210],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const SAMPLES = [];
{
  const per = 44, n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) SAMPLES.push(catmull(p0, p1, p2, p3, j / per));
  }
}
export const N = SAMPLES.length;
export const TANGENT = [], NORMAL = [], ARC = [0];
for (let i = 0; i < N; i++) {
  const a = SAMPLES[(i - 1 + N) % N], b = SAMPLES[(i + 1) % N];
  const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
  TANGENT.push([dx / m, dy / m]);
  NORMAL.push([-dy / m, dx / m]);
}
for (let i = 1; i <= N; i++) {
  const a = SAMPLES[i - 1], b = SAMPLES[i % N];
  ARC.push(ARC[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
export const TRACK_LEN = ARC[N];

// The start line: the sample nearest the southern straight's midpoint.
export const START_I = (() => {
  let best = 0, bd = 1e18;
  SAMPLES.forEach((p, i) => {
    const d = (p[0] + 60) ** 2 + (p[1] - 640) ** 2;
    if (d < bd) { bd = d; best = i; }
  });
  return best;
})();
export const START_S = ARC[START_I];

export function wrapS(s) { return ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN; }

// Point + frame at arc length s (s measured from sample 0).
export function atS(s, lateral = 0) {
  s = wrapS(s);
  let lo = 0, hi = N;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (ARC[mid + 1] < s) lo = mid + 1; else hi = mid; }
  const i = lo, seg = ARC[i + 1] - ARC[i] || 1, t = (s - ARC[i]) / seg;
  const a = SAMPLES[i], b = SAMPLES[(i + 1) % N];
  const nx = NORMAL[i][0], ny = NORMAL[i][1];
  return {
    x: a[0] + (b[0] - a[0]) * t + nx * lateral,
    y: a[1] + (b[1] - a[1]) * t + ny * lateral,
    tx: TANGENT[i][0], ty: TANGENT[i][1], nx, ny, i,
    angle: Math.atan2(TANGENT[i][1], TANGENT[i][0]),
  };
}

// Nearest centreline sample to (x,y), searching a window around a hint
// index so a kart never snaps to the far side of the loop.
export function nearest(x, y, hint = -1) {
  let best = 0, bd = 1e18;
  const scan = (i) => {
    const p = SAMPLES[((i % N) + N) % N];
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
    if (d < bd) { bd = d; best = ((i % N) + N) % N; }
  };
  if (hint < 0) { for (let i = 0; i < N; i += 2) scan(i); for (let k = -2; k <= 2; k++) scan(best + k); }
  else for (let k = -70; k <= 70; k++) scan(hint + k);
  const p = SAMPLES[best], nx = NORMAL[best][0], ny = NORMAL[best][1];
  return {
    i: best, s: ARC[best], dist: Math.sqrt(bd),
    lateral: (x - p[0]) * nx + (y - p[1]) * ny,
    angle: Math.atan2(TANGENT[best][1], TANGENT[best][0]),
  };
}

// How sharply the road bends ahead of arc length s (0 straight, 1 hairpin).
export function bendAhead(s, look = 260) {
  const a = atS(s), b = atS(s + look);
  let d = Math.abs(b.angle - a.angle);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return Math.min(1, d / 1.5);
}

// ---- seeded scenery -------------------------------------------------------
function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const rand = rng(20261223);
export const LANTERNS = [], PINES = [], HOUSES = [], ROCKS = [], UMBRELLAS = [];
for (let s = 60; s < TRACK_LEN; s += 150) {           // lanterns hug both verges
  for (const side of [-1, 1]) {
    const p = atS(s + (side > 0 ? 75 : 0), side * (ROAD_HALF + 34));
    LANTERNS.push({ x: p.x, y: p.y, hue: [18, 42, 350, 160][Math.floor(rand() * 4)], ph: rand() * 6.28 });
  }
}
for (let k = 0; k < 260; k++) {                        // pines, kept off the road
  const x = -1250 + rand() * 2500, y = -1050 + rand() * 1950;
  if (nearest(x, y).dist > ROAD_HALF + 95) PINES.push({ x, y, r: 17 + rand() * 22, tone: rand() });
}
for (let k = 0; k < 46; k++) {                         // harbour houses
  const x = -1200 + rand() * 2400, y = -1000 + rand() * 1900;
  if (nearest(x, y).dist > ROAD_HALF + 150) HOUSES.push({ x, y, w: 44 + rand() * 30, h: 34 + rand() * 22, rot: rand() * 6.28, c: ['#e8dcc4', '#dfc9a8', '#cfe0e4', '#ecd2c0'][k % 4], roof: ['#b5523c', '#8c4a56', '#3f6d7a'][k % 3] });
}
for (let k = 0; k < 90; k++) {
  const x = -1300 + rand() * 2600, y = -1100 + rand() * 2050;
  if (nearest(x, y).dist > ROAD_HALF + 60) ROCKS.push({ x, y, r: 6 + rand() * 15 });
}
for (let k = 0; k < 26; k++) {                         // beach umbrellas, south shore
  UMBRELLAS.push({ x: -1050 + rand() * 2150, y: 830 + rand() * 190, c: ['#e4572e', '#f2b134', '#2a9d8f', '#e76f9a'][k % 4] });
}

// Item boxes and boost pads at fixed stations around the lap.
export const ITEM_STATIONS = [0.10, 0.30, 0.52, 0.72, 0.90].map((f) => wrapS(START_S + f * TRACK_LEN));
export const BOOST_STATIONS = [0.20, 0.43, 0.63, 0.83].map((f) => wrapS(START_S + f * TRACK_LEN));
export const TOKEN_STATIONS = [];
for (let f = 0.04; f < 1; f += 0.055) TOKEN_STATIONS.push(wrapS(START_S + f * TRACK_LEN));
