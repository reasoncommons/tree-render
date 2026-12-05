// PNG output through headless Chrome; skipped when no browser is found.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findBrowser, browserCandidates, pngEngine, svgToPng, htmlToPng, pngSize, svgSize, fontProbe } from '../scripts/png.js';
import { resvgAvailable, embeddedFonts, woffToSfnt } from '../scripts/png-resvg.js';
import opentype from 'opentype.js';
import { renderStyle2 } from '../src/styles2/index.js';
import { FONT_DIR } from '../src/coggle/text.js';
import { layout } from '../src/layout.js';
import { draw } from '../src/draw.js';
import { parse } from '../src/parse.js';
import { createMeasurer, fontFaceCSS } from '../src/measure-node.js';
import { readExample } from './helpers.js';

const browser = findBrowser();
const skip = !browser && 'no Chrome or Chromium found';
const measure = await createMeasurer();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tree-render-test-'));
const cover = draw(layout(parse(readExample('wise-ai-questions.md')), { format: '4x5', depth: 1, frame: { kicker: 'Wise AI', footer: 'Life Itself' } }, measure), { fontCSS: fontFaceCSS() });

test('findBrowser: a missing $CHROME gives null, not a guess', () => {
  assert.equal(findBrowser({ CHROME: '/nonexistent/chrome' }), null);
});

test('findBrowser: Chrome, Chromium and Edge at the usual places on each platform, and on PATH', () => {
  const only = (p) => ({ exists: (f) => f === p });
  const mac = '/Applications/Chromium.app/Contents/MacOS/Chromium';
  assert.equal(findBrowser({}, { platform: 'darwin', home: '/Users/u', ...only(mac) }), mac);
  const userMac = '/Users/u/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  assert.equal(findBrowser({}, { platform: 'darwin', home: '/Users/u', ...only(userMac) }), userMac);
  const snap = '/snap/bin/chromium';
  assert.equal(findBrowser({ PATH: '/usr/local/bin:/snap/bin' }, { platform: 'linux', home: '/home/u', ...only(snap) }), snap);
  const nix = '/nix/profile/bin/chromium-browser';
  assert.equal(findBrowser({ PATH: '/nix/profile/bin' }, { platform: 'linux', home: '/home/u', ...only(nix) }), nix);
  const win = { PROGRAMFILES: 'C:\\Program Files', 'PROGRAMFILES(X86)': 'C:\\Program Files (x86)', LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local' };
  const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  assert.equal(findBrowser(win, { platform: 'win32', home: 'C:\\Users\\u', ...only(chrome) }), chrome);
  assert.equal(findBrowser(win, { platform: 'win32', home: 'C:\\Users\\u', ...only(edge) }), edge);
  // Chrome before Edge where both are installed; nothing found gives null.
  assert.equal(findBrowser(win, { platform: 'win32', home: 'C:\\Users\\u', exists: (f) => f === chrome || f === edge }), chrome);
  assert.equal(findBrowser({ PATH: '/usr/bin' }, { platform: 'linux', home: '/home/u', exists: () => false }), null);
  assert.ok(browserCandidates({}, 'linux', '/home/u').includes('/usr/bin/google-chrome'));
});

test('pngEngine: $TREE_RENDER_PNG forces an engine; an unknown one is an error', () => {
  assert.equal(pngEngine({ TREE_RENDER_PNG: 'resvg' }), 'resvg');
  assert.equal(pngEngine({ TREE_RENDER_PNG: 'chrome' }), 'chrome');
  assert.throws(() => pngEngine({ TREE_RENDER_PNG: 'cairo' }), /unknown engine/);
  // No browser: resvg when it is installed, else chrome (which then reports that there is none).
  assert.equal(pngEngine({ CHROME: '/nonexistent/chrome' }), resvgAvailable() ? 'resvg' : 'chrome');
});

test('woffToSfnt: the unpacked font parses and keeps its glyphs', () => {
  const b = woffToSfnt(fs.readFileSync(path.join(FONT_DIR, 'IBMPlexSans-Regular.woff')));
  const f = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  assert.equal(f.unitsPerEm, 1000);
  assert.ok(f.charToGlyph('g').advanceWidth > 0);
});

// The no-browser engine. Skipped where the optional @resvg/resvg-js has no build for the platform.
const noResvg = !resvgAvailable() && '@resvg/resvg-js is not installed';
const leadTree = parse('- Why?\n  - **Bold lead** then plain text\n    - a leaf\n');

test('resvg: embedded fonts are named and weighted as their @font-face rule says', async () => {
  // Bricolage's SemiBold file calls itself the Regular of another family: resvg would never pick it for the bold lead.
  const { svg } = await renderStyle2(leadTree, { style: 'ribbon', font: 'bricolage', outDir: dir, name: 'lead', png: false });
  const fonts = embeddedFonts(svg);
  assert.deepEqual(fonts.map(f => [f.family, f.weight]), [['Bricolage Grotesque', 400], ['Bricolage Grotesque', 600]]);
  for (const f of fonts) {
    const o = opentype.parse(f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength));
    assert.equal(o.names.windows.fontFamily.en, 'Bricolage Grotesque');
    assert.equal(o.tables.os2.usWeightClass, f.weight);
  }
});

test('resvg: a PNG of exactly W × H × scale, with the text drawn', { skip: noResvg }, async () => {
  const { svg } = await renderStyle2(leadTree, { style: 'ribbon', outDir: dir, name: 'lead', png: false });
  const { width, height } = svgSize(svg);
  const r = svgToPng(svg, { out: path.join(dir, 'resvg.png'), scale: 2, engine: 'resvg' });
  assert.equal(r.engine, 'resvg');
  assert.deepEqual(pngSize(r.out), { width: width * 2, height: height * 2 });
  // Without its text the same SVG gives a smaller file: the labels were found and drawn.
  svgToPng(svg.replace(/<text[\s\S]*?<\/text>/g, ''), { out: path.join(dir, 'resvg-blank.png'), scale: 2, engine: 'resvg' });
  assert.ok(fs.statSync(r.out).size > fs.statSync(path.join(dir, 'resvg-blank.png')).size * 1.5);
});

test('svgSize reads the canvas', () => {
  assert.deepEqual(svgSize(cover), { width: 1080, height: 1350 });
});

test('svgToPng: exactly W × H, and × scale', { skip }, () => {
  const a = svgToPng(cover, { out: path.join(dir, 'a.png') });
  assert.deepEqual(pngSize(a.out), { width: 1080, height: 1350 });
  const b = svgToPng(cover, { out: path.join(dir, 'b.png'), scale: 2 });
  assert.deepEqual(pngSize(b.out), { width: 2160, height: 2700 });
});

test('the cover renders with Apfel Grotezk: browser glyph widths match opentype.js, not the fallback', { skip }, () => {
  const p = fontProbe(cover);
  assert.ok(p && p.regular && p.mittel, JSON.stringify(p));
  const r = measure('Hamburgefonstiv', 40, 'R'), m = measure('Hamburgefonstiv', 40, 'M');
  assert.ok(Math.abs(p.widthRegular - r) / r < 0.015, `regular ${p.widthRegular} vs ${r}`);
  assert.ok(Math.abs(p.widthMittel - m) / m < 0.015, `mittel ${p.widthMittel} vs ${m}`);
  assert.notEqual(p.widthRegular, p.widthFallback);
});

test('htmlToPng: a phone-width viewport through the iframe', { skip }, () => {
  const page = path.join(dir, 'w.html');
  fs.writeFileSync(page, '<!doctype html><body style="margin:0;background:#f00"><div id=w></div><script>document.getElementById("w").textContent=innerWidth</script>');
  const r = htmlToPng(page, { out: path.join(dir, 'w.png'), width: 390, height: 844 });
  assert.deepEqual(pngSize(r.out), { width: 390, height: 844 });
});

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
