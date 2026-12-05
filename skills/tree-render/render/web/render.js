// web/render.js: tree text → SVG with the same render path as bin/render.js (renderCoggle / renderStyle2 with
// png: false), plus the result line the CLI prints. Pure apart from the font reads, which the browser build serves
// from inlined bytes (web/shims/fs.js), so the page's SVG is byte-identical to the CLI's (test/web.test.js).
import { importTree } from '../src/import.js';
import { renderCoggle } from '../src/coggle/render.js';
import { findCollisions } from '../src/coggle/collide.js';
import { FONTS } from '../src/coggle/styles.js';
import { renderStyle2, deeperThan } from '../src/styles2/index.js';
import { PALETTE_NAMES } from '../src/palettes.js';

export { importTree, FONTS, PALETTE_NAMES };
export const STYLES = ['ribbon', 'coggle-exact', 'coggle-thin', 'dendrogram', 'lanes'];
export const COGGLE = ['coggle-exact', 'coggle-thin'];
export const ROOT_STYLES = ['dot', 'centre', 'box', 'outline'];

const count = (n) => n.children.reduce((s, c) => s + 1 + count(c), 0);
const depthOf = (n) => n.children.reduce((d, c) => Math.max(d, 1 + depthOf(c)), 0);

// Facts about a parsed tree: nodes (root included), depth (levels below the root), deeper (nodes the two-level
// styles don't draw).
export function treeStats(tree) {
  return tree.root ? { nodes: 1 + count(tree.root), depth: depthOf(tree.root), deeper: deeperThan(tree.root, 2) } : { nodes: 0, depth: 0, deeper: 0 };
}

// text → { svg, width, height, ok, lines: [{ kind: 'ok'|'warn'|'error'|'note', text }], tree, stats, format,
// markdown }. No tree in the text → svg null and an error line. Options as the CLI's flags: style, palette, font,
// rootStyle (dot|centre|box|outline; ribbon, dendrogram, lanes). Bad option values throw, as the CLI's usage errors.
export async function renderTree(text, { style = 'ribbon', palette, font, rootStyle, filename = '' } = {}) {
  if (!STYLES.includes(style)) throw new Error(`unknown style "${style}" (have: ${STYLES.join(', ')})`);
  const { tree, format, markdown, warnings } = importTree(text, filename);
  const stats = treeStats(tree);
  const lines = warnings.map(text => ({ kind: 'warn', text }));
  if (!tree.root) return { svg: null, ok: false, lines: [{ kind: 'error', text: 'No tree found: expected nested "-" bullets, a .mm file or an indented outline.' }, ...lines], tree, stats, format, markdown };
  // ribbon, dendrogram and lanes lay out the root against its branches: a root alone has nothing to draw.
  if (!COGGLE.includes(style) && !tree.root.children.length) return { svg: null, ok: false, lines: [{ kind: 'error', text: `Only a root so far: add a point under it (a line starting "  - "). ${style} needs at least one.` }, ...lines], tree, stats, format, markdown };
  palette = palette || undefined; font = font || undefined;
  const extra = [palette && `palette ${palette}`, font && `font ${font}`];
  let svg, hits;
  if (COGGLE.includes(style)) {
    const r = await renderCoggle(tree, { style, font, palette, png: false, avoidCollisions: true });
    svg = r.svg;
    hits = findCollisions(r.L).map(h => `branch ${h.branch} crosses label ${h.label}`);
  } else {
    const r = await renderStyle2(tree, { style, png: false, rootBox: rootStyle === 'box' ? true : rootStyle === 'outline' ? 'outline' : false, rootCentre: rootStyle === 'centre', palette, font });
    svg = r.svg; hits = r.issues;
    extra.unshift(rootStyle && `root ${rootStyle}`);
    if (r.dropped) lines.push({ kind: 'note', text: `${style} draws two levels below the root; ${r.dropped} deeper node${r.dropped > 1 ? 's are' : ' is'} not drawn (coggle-exact draws every level)` });
  }
  const [, width, height] = /width="(\d+(?:\.\d+)?)" height="(\d+(?:\.\d+)?)"/.exec(svg).map(Number);
  const head = [`style ${style}`, ...extra.filter(Boolean), `${width}×${height}`, `${stats.nodes} nodes, ${stats.depth} level${stats.depth === 1 ? '' : 's'} deep`, hits.length ? 'FAILED' : 'ok'].join(' · ');
  lines.unshift({ kind: hits.length ? 'error' : 'ok', text: head }, ...hits.map(h => ({ kind: 'warn', text: 'overlap: ' + h + ' (shorten the text)' })));
  return { svg, width, height, ok: !hits.length, lines, tree, stats, format, markdown };
}
