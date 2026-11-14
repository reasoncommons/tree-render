// styles2/shared.js: helpers shared by the ribbon, dendrogram and lanes styles (and the round-2 mock-ups in
// src/directions/): the accent branch, the horizontal-tangent S-curve, a tapered filled ribbon along it, and the root.
import { sampleCubic, block, typo, xMiddleOf } from '../directions/common.js';
import { branchSegments, R_MAX } from '../coggle/geometry.js';

export const RED = '#d7261e';
const f = (q) => `${q.x.toFixed(2)} ${q.y.toFixed(2)}`;

// The branch to highlight in red: the level-1 node marked `accent`, else the first whose lead (or text)
// starts with "So" (unless marked `accent: false`, e.g. a "So…" question in a question tree). -1 if neither.
export function accentIndex(root) {
  const i = root.children.findIndex(c => c.accent);
  return i >= 0 ? i : root.children.findIndex(c => c.accent !== false && /^So\b/.test(c.lead || c.text));
}

// The S-curve: cubic Bézier with horizontal tangents at both ends (C x0+0.5dx,y0  x1-0.45dx,y1  x1,y1).
// `spread` shifts the first control point vertically, so branches leaving one point fan apart at once.
export function sCurve(from, to, { spread = 0 } = {}) {
  const dx = to.x - from.x;
  return [{ ...from }, { x: from.x + 0.5 * dx, y: from.y + spread }, { x: to.x - 0.45 * dx, y: to.y }, { ...to }];
}

export const cubicD = (p) => `M ${f(p[0])} C ${f(p[1])} ${f(p[2])} ${f(p[3])}`;

// A filled ribbon along cubic p, w0 wide at the start tapering linearly to w1 at the end, with round caps.
// Returns { d, pts } (pts: the centre line, for bounds and overlap checks).
export function ribbon(p, w0, w1, k = 64) {
  const pts = sampleCubic(...p, k);
  const der = (t) => {
    const u = 1 - t;
    return {
      x: 3 * u * u * (p[1].x - p[0].x) + 6 * u * t * (p[2].x - p[1].x) + 3 * t * t * (p[3].x - p[2].x),
      y: 3 * u * u * (p[1].y - p[0].y) + 6 * u * t * (p[2].y - p[1].y) + 3 * t * t * (p[3].y - p[2].y),
    };
  };
  const L = [], R = [];
  pts.forEach((q, i) => {
    const t = i / k, d = der(t), len = Math.hypot(d.x, d.y) || 1, h = (w0 + (w1 - w0) * t) / 2;
    const nx = -d.y / len, ny = d.x / len;
    L.push({ x: q.x + nx * h, y: q.y + ny * h });
    R.push({ x: q.x - nx * h, y: q.y - ny * h });
  });
  const r0 = w0 / 2, r1 = w1 / 2;
  const d = `M ${f(L[0])} L ${L.slice(1).map(f).join(' ')} A ${r1} ${r1} 0 0 0 ${f(R[k])} L ${R.slice(0, k).reverse().map(f).join(' ')} A ${r0} ${r0} 0 0 0 ${f(L[0])} Z`;
  return { d, pts };
}

// Evenly spread offsets in [-s, s] for n branches.
export const spreads = (n, s) => Array.from({ length: n }, (_, i) => (n > 1 ? -s + (2 * s * i) / (n - 1) : 0));

// Balanced wrap: the narrowest column (down to half of maxWidth) that keeps the same number of lines as a
// greedy wrap at maxWidth, so the last line is not a lone word.
export function balanced(runs, size, maxWidth, opts) {
  const b = block(runs, size, maxWidth, opts), n = b.lines.length;
  if (n < 2) return b;
  let lo = maxWidth / 2, hi = maxWidth;
  while (hi - lo > 2) { const mid = (lo + hi) / 2; if (block(runs, size, mid, opts).lines.length === n) hi = mid; else lo = mid; }
  return block(runs, size, hi, opts);
}

// The root question, bold, vertically centred on y (the middle of its first and last lines' x-heights).
//   plain: right-aligned so it ends at x = 0, with a dot `gap` px to its right that the branches leave.
//   box:   a light Coggle-like box (no border, no chevrons) ending at x = 0; the branches leave its right
//          edge at mid-height. box: 'outline' draws a square-cornered box as a thin stroke (`boxStroke`), no fill.
//   centre: like plain, but the lines are centred on each other (the block still ends at x = 0).
// `ink`: text and dot colour; `boxFill`: the box's fill (a palette's root fill); `url`: make the root a link.
// Returns { from, draw }: `from` is where the branches start; call draw() after the branches so the dot, box
// and text sit on top of them.
// The root's size and wrap: a one-level tree (no grandchildren; short labels) caps the root at FLAT_ROOT × the
// level-1 size so it doesn't dominate; deeper trees keep `root` as is.
export const FLAT_ROOT = 1.15;
export function rootFor(tree, root, l1Size) {
  const flat = tree.root.children.length && tree.root.children.every(c => !c.children.length);
  return flat ? { ...root, size: Math.min(root.size, Math.round(FLAT_ROOT * l1Size)) } : root;
}

export const ROOT_BOX = { fill: '#ececec', radius: 8, padX: 16, padY: 10 };
export function placeRoot(cv, text, y, { size, wrap, dot, gap, box = false, centre = false, ink = '#1a1a1a', boxFill = ROOT_BOX.fill, boxStroke = '#5d584f', url = null }) {
  const b = balanced([{ text: typo(text), weight: 600, role: 'lead' }], size, wrap, { leading: 1.2 });
  const top = y - (xMiddleOf(b, 0) + xMiddleOf(b, 0, b.lines.length - 1)) / 2;
  if (!box) {
    const from = { x: gap + dot, y };
    return { from, draw: () => { cv.circle(from.x, y, dot, { fill: ink }); cv.text(b, centre ? -b.w / 2 : 0, top, { align: centre ? 'middle' : 'end', lead: { fill: ink }, url }); } };
  }
  const B = ROOT_BOX, w = b.w + 2 * B.padX, h = b.h + 2 * B.padY, x0 = -w, y0 = y - h / 2; // centred on the text's visual middle
  return {
    from: { x: 0, y },
    draw: () => {
      const paint = box === 'outline' ? `fill="none" stroke="${boxStroke}" stroke-width="1.25"` : `fill="${boxFill}"`;
      cv.els.push(`<rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="${box === 'outline' ? 0 : B.radius}" ${paint}/>`);
      cv.strokes.push({ pts: [{ x: x0, y: y0 }, { x: 0, y: y0 + h }], width: 0 });
      cv.text(b, -w / 2, top, { align: 'middle', lead: { fill: ink }, url });
    },
  };
}

// `curve: 'coggle'` (bead tree_render-5q0.8): Coggle's branch cubic (coggle/geometry.js, coggle-spec.md "Control
// points") in place of sCurve. The S is drawn over the whole run (nothing sits between the root and the level-1
// column, so there is no label to clear and no reason for a shorter S-run); branchSegments lengthens nothing then,
// and only inserts a vertical when a branch rises more than R_MAX × its run. Short branches (chord < 75 px) get
// Coggle's pull-in. Returns segments ({ c } cubics, { l } lines).
// 'ribbon' is the default: the styles' own S (sCurve, a fixed shape whatever the rise; Rufus, 2026-11-14: "i do like
// old ribbon curves ... keep as default ... and keep coggle curves as option"); 'current' is its old name, kept as an
// alias. 'coggle' (and 'coggle-l1') is the option, over the curvature rule's run (coggleReach).
export const CURVES = ['ribbon', 'coggle', 'coggle-l1', 'current'];
export const DEFAULT_CURVE = 'ribbon';
export function checkCurve(curve = DEFAULT_CURVE) {
  if (!CURVES.includes(curve)) throw new Error(`unknown curve "${curve}" (have: ${CURVES.join(', ')})`);
  return curve === 'current' ? 'ribbon' : curve;
}

// The level-1 run (root dot to the level-1 dots) for Coggle's curve, by the curvature rule
// (docs/design/references/coggle-curvature.md): Coggle's corners are about a third of the run the S is drawn over,
// whatever the rise, so the run sets the look. Nothing sits between the root and the level-1 column, so the whole
// run is the S-run (no flat tail). The run is
//   - at least the floor, REACH.floor px at these styles' level-1 size (REACH.l1Size), scaled with the level-1 size;
//   - long enough that the outermost branch's aspect (rise / run) is at most REACH.aspect (Coggle's own look; at
//     aspect 1.5–1.7 the outer branches read as vertical pipes with two tight corners: q2, 2026-11-14), but this
//     lengthening stops at REACH.cap × the floor, so a very tall list does not push the text far out;
//   - and always long enough that the aspect is at most R_MAX (3): past that the S leans back (geometry.js).
// `rise`: the largest |dy| from the root to a level-1 dot.
export const REACH = { floor: 320, l1Size: 20, aspect: 1.3, cap: 1.5 };
export function coggleReach(rise, l1Size = REACH.l1Size) {
  const floor = REACH.floor * (l1Size / REACH.l1Size);
  return Math.max(floor, Math.min(rise / REACH.aspect, REACH.cap * floor), rise / R_MAX);
}
export const coggleCurve = (from, to) => branchSegments(from, to, { sRun: Math.abs(to.x - from.x) });
export const segsD = (segs) => segs.map((g, i) => (i ? '' : `M ${f((g.c || g.l)[0])} `) + (g.c ? `C ${f(g.c[1])} ${f(g.c[2])} ${f(g.c[3])}` : `L ${f(g.l[1])}`)).join(' ');
export const segsPts = (segs, k = 64) => segs.flatMap((g, i) => (g.c ? sampleCubic(...g.c, k) : g.l).slice(i ? 1 : 0));

// A filled ribbon along a sampled centre line `pts`, w0 wide at the start tapering to w1 at the end by arc length,
// with round caps (ribbon() for a polyline: normals from neighbouring samples).
export function ribbonAlong(pts, w0, w1) {
  const n = pts.length - 1, len = [0];
  for (let i = 1; i <= n; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const L = [], R = [];
  pts.forEach((q, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    const h = (w0 + (w1 - w0) * (len[i] / (len[n] || 1))) / 2, nx = -dy / l, ny = dx / l;
    L.push({ x: q.x + nx * h, y: q.y + ny * h });
    R.push({ x: q.x - nx * h, y: q.y - ny * h });
  });
  const r0 = w0 / 2, r1 = w1 / 2;
  const d = `M ${f(L[0])} L ${L.slice(1).map(f).join(' ')} A ${r1} ${r1} 0 0 0 ${f(R[n])} L ${R.slice(0, n).reverse().map(f).join(' ')} A ${r0} ${r0} 0 0 0 ${f(L[0])} Z`;
  return { d, pts };
}
