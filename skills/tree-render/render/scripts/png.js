#!/usr/bin/env node
// png.js: screenshots with headless Chrome (task 6).
//   node scripts/png.js in.svg  [--out x.png] [--scale 2]
//   node scripts/png.js in.html --width 390 --height 844 [--out x.png] [--scale 2] [--full]
// An SVG is wrapped in a minimal HTML page and shot at its own width × height. An HTML page is loaded
// in an iframe of exactly width × height (Chrome floors its window at 500 px, so a phone width needs the
// iframe). Browser: $CHROME, else Chrome, Chromium or Edge at the usual macOS, Linux and Windows places and on
// PATH, else Playwright's chromium or headless shell in its cache. With no browser, an SVG is drawn by resvg
// instead (png-resvg.js), when @resvg/resvg-js is installed; $TREE_RENDER_PNG=chrome|resvg forces one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resvgAvailable, svgToPngResvg } from './png-resvg.js';

// Where a browser may be, best first, for `platform` (a process.platform value). Entries are absolute paths.
export function browserCandidates(env = process.env, platform = process.platform, home = os.homedir()) {
  if (platform === 'darwin') {
    const apps = ['Google Chrome.app/Contents/MacOS/Google Chrome', 'Chromium.app/Contents/MacOS/Chromium', 'Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary', 'Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
    return ['/Applications', path.join(home, 'Applications')].flatMap(root => apps.map(a => path.join(root, a)));
  }
  if (platform === 'win32') {
    const w = path.win32;
    const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean);
    const apps = [['Google', 'Chrome', 'Application', 'chrome.exe'], ['Chromium', 'Application', 'chrome.exe'], ['Microsoft', 'Edge', 'Application', 'msedge.exe']];
    return [...apps.flatMap(a => roots.map(root => w.join(root, ...a))), ...onPath(['chrome.exe', 'chromium.exe', 'msedge.exe'], env, w, ';')];
  }
  const names = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'];
  return [...onPath(names, env, path.posix, ':'), ...['/usr/bin', '/usr/local/bin', '/snap/bin', '/opt/google/chrome'].flatMap(d => names.map(n => path.posix.join(d, n)))];
}
function onPath(names, env, p, sep) {
  const dirs = (env.PATH || env.Path || '').split(sep).filter(Boolean);
  return names.flatMap(n => dirs.map(d => p.join(d, n)));
}

// The browser to use, or null. A $CHROME that does not exist gives null, not a guess.
export function findBrowser(env = process.env, { platform = process.platform, exists = fs.existsSync, home = os.homedir() } = {}) {
  if (env.CHROME) return exists(env.CHROME) ? env.CHROME : null;
  return browserCandidates(env, platform, home).find(p => exists(p)) || playwrightBrowser(env, home, exists);
}
export { playwrightBrowser };

function playwrightBrowser(env = process.env, home = os.homedir(), exists = fs.existsSync) {
  const roots = [path.join(home, 'Library', 'Caches', 'ms-playwright'), path.join(home, '.cache', 'ms-playwright'), ...(env.LOCALAPPDATA ? [path.join(env.LOCALAPPDATA, 'ms-playwright')] : [])];
  const found = [];
  for (const root of roots) {
    if (!exists(root)) continue;
    for (const d of safeList(root).sort().reverse()) {
      const base = path.join(root, d);
      if (d.startsWith('chromium_headless_shell-')) {
        for (const sub of safeList(base)) found.push(path.join(base, sub, 'chrome-headless-shell'), path.join(base, sub, 'chrome-headless-shell.exe'));
      } else if (d.startsWith('chromium-')) {
        for (const sub of safeList(base)) {
          found.push(path.join(base, sub, 'Chromium.app', 'Contents', 'MacOS', 'Chromium'));
          found.push(path.join(base, sub, 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'));
          found.push(path.join(base, sub, 'chrome'), path.join(base, sub, 'chrome.exe'));
        }
      }
    }
  }
  return found.find(p => exists(p)) || null;
}
function safeList(d) { try { return fs.readdirSync(d); } catch { return []; } }

export class NoBrowserError extends Error {}
function browserOrThrow() {
  const b = findBrowser();
  if (!b) throw new NoBrowserError('tree-render: PNG needs Google Chrome, Chromium or Edge (set CHROME=/path/to/chrome if it is installed somewhere unusual), or the optional @resvg/resvg-js package (`npm install @resvg/resvg-js`). The SVG needs neither: use --no-png.');
  return b;
}
const isHeadlessShell = b => /headless[-_]shell/.test(b);

function run(browser, args) {
  const mode = isHeadlessShell(browser) ? [] : ['--headless=new'];
  return execFileSync(browser, [...mode, '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', ...args],
    { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20, timeout: 60000 });
}

// Width × height from a PNG header.
export function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 1, 4) !== 'PNG') throw new Error(`${file} is not a PNG`);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

export function svgSize(svg) {
  const m = /<svg\b[^>]*?\swidth="([\d.]+)"[^>]*?\sheight="([\d.]+)"/.exec(svg);
  if (!m) throw new Error('SVG has no width and height');
  return { width: Math.ceil(+m[1]), height: Math.ceil(+m[2]) };
}

function tmpDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'tree-render-png-')); }

// Shoots `htmlFile` (a page sized to width × height) to `out`.
function shoot(htmlFile, { width, height, scale = 1, out, budget = 4000 }) {
  const browser = browserOrThrow();
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  run(browser, [`--virtual-time-budget=${budget}`, `--force-device-scale-factor=${scale}`, `--window-size=${width},${height}`,
    `--screenshot=${path.resolve(out)}`, pathToFileURL(path.resolve(htmlFile)).href]);
  if (!fs.existsSync(out)) throw new Error(`browser wrote no PNG to ${out}`);
  return out;
}

const PROBE = `<pre id="tree-render-fonts" style="display:none"></pre><script>
(async () => {
  await Promise.all([document.fonts.load('40px ApfelRegular'), document.fonts.load('40px ApfelMittel')]);
  const c = document.createElement('canvas').getContext('2d'), w = f => { c.font = '40px ' + f; return +c.measureText('Hamburgefonstiv').width.toFixed(2); };
  document.getElementById('tree-render-fonts').textContent = JSON.stringify({ regular: document.fonts.check('40px ApfelRegular'), mittel: document.fonts.check('40px ApfelMittel'), widthRegular: w('ApfelRegular'), widthMittel: w('ApfelMittel'), widthFallback: w('serif') });
})();
</script>`;

// The page stays hidden until every embedded font has loaded, then is shown in one fresh paint: a shot painted first
// in a fallback face and repainted on the swap once lost a strip of a label (2026-11-13, Bricolage: the bottom of
// "could erode." cut off, though the canvas had 35 px of room; not reproducible, so this removes the swap).
const FONT_GATE = `<script>(async () => {
  try { await Promise.all([...document.fonts].map(f => f.load())); await document.fonts.ready; } catch (e) {}
  requestAnimationFrame(() => { document.body.style.visibility = 'visible'; });
})();</script>`;

function svgPage(svg, probe = false) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}body{visibility:hidden}svg{display:block}</style></head><body>${svg}${probe ? PROBE : ''}${FONT_GATE}</body></html>`;
}

// Which engine draws an SVG's PNG: 'chrome' or 'resvg'. $TREE_RENDER_PNG forces one; otherwise a browser when
// there is one (the reference rendering), else resvg when it is installed.
export function pngEngine(env = process.env) {
  const want = env.TREE_RENDER_PNG;
  if (want && !['chrome', 'resvg', 'auto'].includes(want)) throw new Error(`TREE_RENDER_PNG: unknown engine "${want}" (have: chrome, resvg)`);
  if (want === 'chrome' || want === 'resvg') return want;
  return !findBrowser(env) && resvgAvailable() ? 'resvg' : 'chrome';
}

let noted = false;
// SVG string → PNG of exactly its width × height × scale.
export function svgToPng(svg, { out, scale = 1, engine = pngEngine() }) {
  const { width, height } = svgSize(svg);
  if (engine === 'resvg') {
    if (!resvgAvailable()) throw new NoBrowserError('tree-render: the resvg PNG engine needs the optional @resvg/resvg-js package (`npm install @resvg/resvg-js`).');
    if (!process.env.TREE_RENDER_PNG && !noted) { noted = true; process.stderr.write('tree-render: no Chrome, Chromium or Edge found, so the PNG is drawn by resvg (text can sit a fraction of a pixel differently; set CHROME=/path/to/chrome for the reference rendering)\n'); }
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    svgToPngResvg(svg, { out, width: width * scale });
    return { out, width: width * scale, height: height * scale, engine };
  }
  const dir = tmpDir();
  try {
    const page = path.join(dir, 'page.html');
    fs.writeFileSync(page, svgPage(svg));
    shoot(page, { width, height, scale, out });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  return { out, width: width * scale, height: height * scale, engine };
}

// Loads the SVG's fonts in the browser and reports whether Apfel Grotezk is used (glyph widths at 40 px
// differ from the fallback's). Returns { regular, mittel, widthRegular, widthMittel, widthFallback }.
export function fontProbe(svg) {
  const browser = browserOrThrow();
  const dir = tmpDir();
  try {
    const page = path.join(dir, 'probe.html');
    fs.writeFileSync(page, svgPage(svg, true));
    const dom = run(browser, ['--virtual-time-budget=4000', '--dump-dom', pathToFileURL(page).href]).toString();
    const m = /<pre id="tree-render-fonts"[^>]*>([^<]*)<\/pre>/.exec(dom);
    return m && m[1] ? JSON.parse(m[1]) : null;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// HTML page → PNG of its first width × height viewport (or, with fullHeight, as tall as given).
export function htmlToPng(file, { out, width, height, scale = 1, budget = 6000 }) {
  const dir = tmpDir();
  try {
    const wrap = path.join(dir, 'frame.html');
    fs.writeFileSync(wrap, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}iframe{display:block;border:0;width:${width}px;height:${height}px}</style></head><body><iframe src="${pathToFileURL(path.resolve(file)).href}"></iframe></body></html>`);
    shoot(wrap, { width, height, scale, out, budget });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  return { out, width: width * scale, height: height * scale };
}

// CLI
function main(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) args[a.slice(2)] = true; else { args[a.slice(2)] = v; i++; } } else args._.push(a);
  }
  const file = args._[0];
  if (!file || args.help) { process.stdout.write('Usage: png.js <in.svg|in.html> [--out x.png] [--scale 2] [--width W --height H] [--fonts]\n'); return 0; }
  const out = args.out || file.replace(/\.(svg|html)$/, '') + '.png';
  const scale = +(args.scale || 1);
  try {
    if (/\.svg$/.test(file)) {
      const svg = fs.readFileSync(file, 'utf8');
      const r = svgToPng(svg, { out, scale });
      console.log(JSON.stringify({ png: r.out, ...pngSize(r.out), ...(args.fonts ? { fonts: fontProbe(svg) } : {}) }));
    } else {
      const r = htmlToPng(file, { out, scale, width: +(args.width || 1400), height: +(args.height || 1000) });
      console.log(JSON.stringify({ png: r.out, ...pngSize(r.out) }));
    }
  } catch (e) {
    process.stderr.write((e instanceof NoBrowserError ? e.message : String(e.stack || e)) + '\n');
    return e instanceof NoBrowserError ? 3 : 1;
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
