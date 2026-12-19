export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Coordinates are in the editable optical-model space. Positive Z faces the
// viewer; the right lens is centered at (1.02, -0.007, 0.275).
// Tangential approach: keep the eyewear still, pass the outside of its hinge,
// then straighten the camera through the clear center of the right lens.
const desktop = [
  // p, position XYZ, target XYZ, vertical FOV
  [0, [5.1, 1.8, 5.85], [-1.96, 0.2, -1.32], 37],
  [0.085, [4.1, 1.32, 4.26], [-1.07, 0.15, -1.18], 37],
  [0.2, [3.96, 0.88, 2.1], [1.49, 0.16, -0.41], 37],
  [0.33, [2.75, 0.61, 1.7], [1.24, 0.12, -0.06], 36],
  [0.45, [1.77, 0.36, 1.29], [1.1, 0.09, -0.12], 36],
  [0.56, [1.18, 0.19, 0.839], [1.03, 0.038, -0.22], 36],
  [0.67, [1.02, 0.022, 0.415], [1.01, 0.001, -1.3], 36],
  [0.72, [1.02, 0.015, 0.326], [1.02, 0.0, -1.4], 36],
  [0.79, [1.02, 0.015, 0.143], [1.02, 0.0, -1.5], 36],
  [1, [1.02, 0.015, -0.39], [1.02, 0.0, -2.0], 38],
];
const phone = [
  [0, [5.13, 2.1, 11.25], [0.14, 1.24, -0.77], 41],
  [0.085, [4.37, 1.64, 8.25], [0.2, 0.92, -0.6], 41],
  [0.2, [3.33, 0.78, 3.01], [1.27, 0.29, -0.29], 42],
  [0.33, [2.23, 0.47, 1.67], [1.05, 0.14, -0.05], 42],
  [0.45, [1.59, 0.3, 1.25], [1.06, 0.12, -0.17], 41],
  [0.56, [1.15, 0.145, 0.84], [1.025, 0.04, -0.23], 40],
  [0.67, [1.02, 0.028, 0.415], [1.01, 0, -1.3], 39],
  [0.72, [1.02, 0.015, 0.326], [1.02, 0, -1.4], 39],
  [0.79, [1.02, 0.015, 0.143], [1.02, 0, -1.5], 39],
  [1, [1.02, 0.015, -0.39], [1.02, 0, -2.0], 41],
];

function spline(p, entries, field, axis) {
  let i = entries.findIndex((entry) => entry[0] > p) - 1;
  if (i < 0) i = entries.length - 2;
  const a = entries[i],
    b = entries[i + 1],
    prev = entries[Math.max(0, i - 1)],
    next = entries[Math.min(entries.length - 1, i + 2)];
  const v = (o) => (axis === undefined ? o[field] : o[field][axis]);
  const d = b[0] - a[0],
    t = clamp((p - a[0]) / d),
    t2 = t * t,
    t3 = t2 * t;
  const av = v(a),
    bv = v(b),
    gradient = (bv - av) / d;
  // Monotone cubic gradients prevent overshooting past the glass or changing
  // direction between samples. First segment has an immediate non-zero slope.
  function side(g1, g2) {
    return g1 * g2 > 0 ? (2 * g1 * g2) / (g1 + g2) : 0;
  }
  const m0 =
    a === prev ? gradient : side((av - v(prev)) / (a[0] - prev[0]), gradient);
  const m1 =
    b === next ? gradient : side(gradient, (v(next) - bv) / (next[0] - b[0]));
  return (
    (2 * t3 - 3 * t2 + 1) * av +
    (t3 - 2 * t2 + t) * d * m0 +
    (-2 * t3 + 3 * t2) * bv +
    (t3 - t2) * d * m1
  );
}
// The return through the lens reuses the same physical pair of glasses.
// Eye, focus and FOV follow landmarks in the DOM instead of elapsed time.
const returnRoute = (mobile) => [
 [1,[1.02,.015,.326],[1.02,0,-1.4],mobile?39:36],
 [1.18,[1.02,.015,.326],[1.02,0,-1.4],mobile?39:36],
 [1.47,[1.17,.07,.87],[1,.01,-.32],39],
 [2,[3,.78,2.4],[.44,-.16,-.52],44],
 [3,[5,.86,1.14],mobile?[.6,.25,-.68]:[.4,.15,-2.36],51],
 [4,[3.2,2.98,-3.15],[.3,.55,-.77],49],
 [5,[ -3.3,1.34,mobile?11.2:4.7],mobile?[.04,.14,-.76]:[-1.42,-.49,-.77],42],
 [6,[-.14,1.7,mobile?11.2:6.62],[0,mobile?2.16:1.21,-.35],40]
];
const leaving=[returnRoute(false),returnRoute(true)];
export function cameraOnTrack(raw, compact) {
  if(raw>1){
    const route=leaving[compact?1:0];
    return {eye:[0,1,2].map(n=>spline(raw,route,1,n)),look:[0,1,2].map(n=>spline(raw,route,2,n)),
      fov:spline(raw,route,3),reveal:1-.77*ease(1.38,1.92,raw),settle:ease(1.74,4,raw),world:raw<=1.18};
  }
  const p = clamp(raw);
  const route = compact ? phone : desktop;
  return {
    eye: [0, 1, 2].map((n) => spline(p, route, 1, n)),
    look: [0, 1, 2].map((n) => spline(p, route, 2, n)),
    fov: spline(p, route, 3),
    // Keep the visual handoff and transparent surfacing decoupled from UI.
    reveal: ease(0.21, 0.636, p),
    settle: ease(0.1, 0.475, p) * (1 - ease(0.53, 0.67, p)),
    world: p >= 0.735,
  };
}
