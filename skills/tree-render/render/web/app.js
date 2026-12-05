// web/app.js: the browser page (web/index.html; built by scripts/build-web.js). Paste or drop a tree, see it drawn
// live in any of the five styles, download the SVG or a 2x PNG, or copy a link that holds the tree.
// The preview is an <img> of a blob URL, never innerHTML, so a crafted tree or share link can't run script here.
import { renderTree, importTree, treeStats, STYLES, COGGLE, ROOT_STYLES, FONTS, PALETTE_NAMES } from './render.js';
import EXAMPLE from 'tree-render:example';

const $ = (id) => document.getElementById(id);
const ui = { text: $('text'), style: $('style'), palette: $('palette'), font: $('font'), root: $('root'), status: $('status'), preview: $('preview') };
const TWO_LEVEL = STYLES.filter(s => !COGGLE.includes(s));
const HASH_VERSION = 'v1';
const PNG_MAX_SIDE = 16000, PNG_MAX_PIXELS = 120e6;

const option = (sel, value, label = value) => sel.append(new Option(label, value));
STYLES.forEach(s => option(ui.style, s, s === 'ribbon' ? 'ribbon (default)' : s));
PALETTE_NAMES.forEach(p => option(ui.palette, p));
Object.entries(FONTS).forEach(([k, f]) => option(ui.font, k, f.family));
ROOT_STYLES.forEach(r => option(ui.root, r, r === 'dot' ? 'dot (default)' : r));

let filename = '', last = null, url = null, gen = 0, oneShot = [];
// (No filename: the textarea's text is detected as it stands; a loaded .mm is Markdown by then.)
const opts = () => ({ style: ui.style.value, palette: ui.palette.value, font: ui.font.value, rootStyle: ui.root.value === 'dot' ? '' : ui.root.value });

function status(lines) {
  ui.status.replaceChildren(...lines.map(l => { const d = document.createElement('div'); d.className = l.kind; d.textContent = l.text; return d; }));
}

// A blob URL for an SVG string (the caller revokes it).
const svgURL = (svg) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
// The SVG as a decoded <img>: the preview and the PNG both use it. decode() waits for the embedded fonts too.
async function svgImage(svg) {
  const img = new Image(), u = svgURL(svg);
  img.src = u;
  try { await img.decode(); } catch (e) { URL.revokeObjectURL(u); throw new Error('the browser could not draw the SVG'); }
  return { img, url: u };
}

function showEmpty(message) {
  const d = document.createElement('div'); d.id = 'empty';
  const p = document.createElement('p'); p.textContent = message;
  const pre = document.createElement('pre'); pre.textContent = '- How fast should we develop AI?\n  - **The risks are real** and the uncertainty calls for caution.';
  d.append(p, 'For example:', document.createElement('br'), pre);
  ui.preview.replaceChildren(d); ui.preview.style.background = '';
  if (url) URL.revokeObjectURL(url), url = null;
}

async function redraw() {
  const my = ++gen, o = opts();
  $('rootLabel').classList.toggle('off', COGGLE.includes(o.style)); ui.root.disabled = COGGLE.includes(o.style);
  let r;
  try { r = await renderTree(ui.text.value, o); } catch (e) {
    if (my !== gen) return;
    last = null; status([{ kind: 'error', text: 'Render error: ' + (e && e.message || e) }, ...oneShot]); oneShot = [];
    showEmpty('This tree could not be drawn.');
    return;
  }
  if (my !== gen) return;
  const notes = oneShot; oneShot = [];
  last = r.svg ? r : null;
  status([...r.lines, ...notes]);
  if (!r.svg) return showEmpty('Nothing to draw yet.');
  const img = new Image();
  const u = svgURL(r.svg);
  img.src = u; img.alt = r.tree.root.text; img.width = r.width; img.height = r.height;
  ui.preview.replaceChildren(img);
  ui.preview.style.background = (/<rect[^>]*fill="(#[0-9a-f]{3,8})"/i.exec(r.svg) || [])[1] || '#fff';
  if (url) URL.revokeObjectURL(url);
  url = u;
}
let timer;
const later = () => { clearTimeout(timer); timer = setTimeout(redraw, 150); };
ui.text.addEventListener('input', later);
for (const s of [ui.style, ui.palette, ui.font, ui.root]) s.addEventListener('change', redraw);

$('zoom').onclick = () => { const fit = ui.preview.classList.toggle('fit'); $('zoom').textContent = fit ? '100%' : 'Fit'; };

// Load a file's text: a .mm or outline becomes Markdown bullets in the textarea (so it can be edited). A tree deeper
// than two levels switches a two-level style to coggle-exact, which draws every level (typing never switches).
function load(text, name = '') {
  const { tree, format, markdown } = importTree(text, name);
  filename = name;
  ui.text.value = format === 'mm' || format === 'outline' ? markdown : text;
  const { deeper } = treeStats(tree);
  if (deeper && TWO_LEVEL.includes(ui.style.value)) {
    ui.style.value = 'coggle-exact';
    oneShot.push({ kind: 'note', text: `${deeper} node${deeper > 1 ? 's are' : ' is'} deeper than two levels, so switched to coggle-exact, which draws every level` });
  }
  redraw();
}
async function loadFile(f) {
  try { load(await f.text(), f.name); } catch (e) { status([{ kind: 'error', text: `Could not read ${f.name}: ${e.message}` }]); }
}
$('open').onclick = () => $('file').click();
$('file').onchange = (e) => { if (e.target.files[0]) loadFile(e.target.files[0]); e.target.value = ''; };
let drags = 0;
addEventListener('dragenter', (e) => { e.preventDefault(); drags++; document.body.classList.add('drag'); });
addEventListener('dragleave', () => { if (--drags <= 0) drags = 0, document.body.classList.remove('drag'); });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); drags = 0; document.body.classList.remove('drag'); const f = e.dataTransfer.files[0]; if (f) loadFile(f); });

// File names as the CLI's: the tree's file name (else its title, else "tree"), plus the style when it isn't ribbon.
function baseName() {
  const b = filename.replace(/\.(md|json|markdown|mm|txt)$/i, '') || (last && last.tree.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tree';
  return ui.style.value === 'ribbon' ? b : `${b}-${ui.style.value}`;
}
function download(blob, name) {
  const a = document.createElement('a'), u = URL.createObjectURL(blob);
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

// The current SVG drawn at `scale` (2x, or 1x when 2x would be larger than browsers draw): { blob, width, height,
// scale }.
export async function pngBlob(svg = last && last.svg, scale = 2) {
  if (!svg) throw new Error('nothing to draw');
  await document.fonts.ready;
  const { img, url: u } = await svgImage(svg);
  try {
    const w = img.naturalWidth, h = img.naturalHeight;
    if (scale > 1 && (Math.max(w, h) * scale > PNG_MAX_SIDE || w * h * scale * scale > PNG_MAX_PIXELS)) scale = 1;
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('the browser could not make the PNG')), 'image/png'));
    return { blob, width: c.width, height: c.height, scale };
  } finally { URL.revokeObjectURL(u); }
}

$('svg').onclick = () => { if (last) download(new Blob([last.svg], { type: 'image/svg+xml' }), baseName() + '.svg'); };
$('png').onclick = async () => {
  if (!last) return;
  try {
    const r = await pngBlob(last.svg);
    download(r.blob, baseName() + '.png');
    status([...last.lines, { kind: r.scale === 2 ? 'note' : 'warn', text: `PNG ${r.width}×${r.height}${r.scale === 2 ? ' (2x)' : ': drawn at 1x, as 2x would be larger than browsers can draw'}` }]);
  } catch (e) { status([...last.lines, { kind: 'error', text: 'PNG failed: ' + e.message }]); }
};

// Share links: #v1=<base64url of the deflated JSON { t: text, s, p, f, r, n }>. Nothing leaves the browser.
const b64url = (bytes) => btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export async function shareHash() {
  const o = opts();
  const data = { t: ui.text.value, s: o.style, p: o.palette, f: o.font, r: o.rootStyle, n: filename };
  return `#${HASH_VERSION}=` + b64url(await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate-raw')));
}
async function fromHash(hash) {
  const m = /^#(v\d+)=(.*)$/.exec(hash);
  if (!m) return false;
  if (m[1] !== HASH_VERSION) { oneShot.push({ kind: 'warn', text: 'This link is from a newer version of Tree render; showing the example instead.' }); return false; }
  try {
    const d = JSON.parse(new TextDecoder().decode(await pipe(unb64url(m[2]), new DecompressionStream('deflate-raw'))));
    const set = (sel, v) => { if (v && [...sel.options].some(x => x.value === v)) sel.value = v; };
    set(ui.style, d.s); set(ui.palette, d.p); set(ui.font, d.f); set(ui.root, d.r);
    ui.text.value = String(d.t ?? ''); filename = String(d.n || '');
    return true;
  } catch { oneShot.push({ kind: 'error', text: 'This link is damaged (cut short when copied?); showing the example instead.' }); return false; }
}
$('link').onclick = async () => {
  const h = await shareHash();
  history.replaceState(null, '', h);
  try { await navigator.clipboard.writeText(location.href); oneShot.push({ kind: 'note', text: 'Link copied. The tree is in the link itself; nothing was uploaded.' }); }
  catch { oneShot.push({ kind: 'note', text: 'The link is in the address bar (copying was blocked). The tree is in the link itself; nothing was uploaded.' }); }
  redraw();
};

window.treeRender = { renderTree, pngBlob, shareHash, load };
(async () => {
  if (!(await fromHash(location.hash))) ui.text.value = EXAMPLE, filename = 'speed-of-wisdom.md';
  redraw();
})();
