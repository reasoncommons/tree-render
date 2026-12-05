// The browser page (npm run build:web): one self-contained file, and the same SVG as the CLI, byte for byte.
// Runs the build (fails, not skips, if esbuild is missing), then imports out/web/render.mjs, the page's render path
// bundled with the browser shims, and compares its SVG with bin/render.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { EXAMPLES, here } from './helpers.js';

const ROOT = path.join(here, '..');
const OUT = path.join(ROOT, 'out', 'web');
const EXAMPLE = path.join(EXAMPLES, 'speed-of-wisdom.md');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tree-render-web-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const build = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build-web.js')], { encoding: 'utf8', cwd: ROOT });

test('a root alone: a plain message for ribbon, dendrogram and lanes (not a crash); the coggle styles draw it', async () => {
  const { renderTree } = await import(pathToFileURL(path.join(OUT, 'render.mjs')).href);
  for (const style of ['ribbon', 'dendrogram', 'lanes']) {
    const r = await renderTree('- hello\n', { style });
    assert.equal(r.svg, null);
    assert.match(r.lines[0].text, /Only a root so far/);
  }
  assert.match((await renderTree('- hello\n', { style: 'coggle-exact' })).svg, /^<svg/);
});

test('build:web writes one self-contained page: no external script, style or font references', () => {
  assert.equal(build.status, 0, build.stderr + build.stdout);
  assert.deepEqual(fs.readdirSync(OUT).sort(), ['index.html', 'render.mjs']);
  const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /<script[^>]*\ssrc=/i);
  assert.doesNotMatch(html, /<link[^>]*\shref=(?!["']?data:)/i); // the icon is a data: URL
  assert.doesNotMatch(html, /@import/i);
  assert.doesNotMatch(html, /url\(\s*['"]?(https?:)?\/\//i);
  assert.doesNotMatch(html, /\bimport\s*\(\s*['"`]https?:/i);
  assert.equal((html.match(/<script>/g) || []).length, 1);
  assert.match(html, /How fast should we develop AI\?/); // the example, inlined
  assert.ok(html.length > 1.5e6 && html.length < 4e6, `size ${html.length}`); // the fonts are in it
  assert.doesNotMatch(html, /measureText|flextree/); // not the legacy canvas engine
});

const cli = (...args) => spawnSync(process.execPath, [path.join(ROOT, 'bin', 'render.js'), EXAMPLE, '--no-png', '--out', dir, ...args], { encoding: 'utf8' });

test('the page renders the same SVG as the CLI, byte for byte, in all five styles and with a palette and font', async () => {
  assert.equal(build.status, 0, build.stderr);
  const web = await import(pathToFileURL(path.join(OUT, 'render.mjs')).href);
  const text = fs.readFileSync(EXAMPLE, 'utf8');
  assert.deepEqual(web.STYLES, ['ribbon', 'coggle-exact', 'coggle-thin', 'dendrogram', 'lanes']);
  for (const style of web.STYLES) {
    const c = cli('--style', style);
    assert.equal(c.status, 0, c.stderr);
    const r = await web.renderTree(text, { style });
    assert.ok(r.svg === fs.readFileSync(path.join(dir, style + '.svg'), 'utf8'), `${style}: SVG differs from the CLI's`);
    assert.equal(r.ok, true);
    assert.match(r.lines[0].text, new RegExp(`^style ${style} · \\d+×\\d+ · 22 nodes, 2 levels deep · ok$`));
  }
  cli('--style', 'ribbon', '--palette', 'wise-ink', '--font', 'bricolage', '--root-style', 'centre', '--name', 'combo');
  const r = await web.renderTree(text, { style: 'ribbon', palette: 'wise-ink', font: 'bricolage', rootStyle: 'centre' });
  assert.ok(r.svg === fs.readFileSync(path.join(dir, 'combo.svg'), 'utf8'), 'palette + font: SVG differs from the CLI\'s');
  cli('--style', 'coggle-thin', '--palette', 'wise-print', '--font', 'atkinson', '--name', 'combo2');
  const r2 = await web.renderTree(text, { style: 'coggle-thin', palette: 'wise-print', font: 'atkinson' });
  assert.ok(r2.svg === fs.readFileSync(path.join(dir, 'combo2.svg'), 'utf8'), 'coggle palette + font: SVG differs from the CLI\'s');
});

test('the page\'s result lines: no tree, a deep tree\'s note, ignored top-level items', async () => {
  const web = await import(pathToFileURL(path.join(OUT, 'render.mjs')).href);
  const none = await web.renderTree('');
  assert.equal(none.svg, null);
  assert.equal(none.lines[0].kind, 'error');
  const deep = await web.renderTree('- R\n  - a\n    - b\n      - c\n  - d\n- other');
  assert.match(deep.lines.map(l => l.text).join('\n'), /5 nodes, 3 levels deep[\s\S]*1 more top-level item[\s\S]*1 deeper node is not drawn/);
  assert.deepEqual(web.treeStats(deep.tree), { nodes: 5, depth: 3, deeper: 1 });
  await assert.rejects(web.renderTree('- R', { style: 'river' }), /unknown style/);
});
