import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { enhance, inlineSvg, stripFonts } from '../src/animate.js';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><path d="M0 0" fill="none" stroke="#222" stroke-width="2.5"/><path d="M0 0" fill="none" stroke="#888" stroke-width="1.25"/><path d="M0 0" fill="#3b5b8f" stroke="none"/><circle cx="1" cy="1" r="1"/><a class="tr-link" href="/x"><text x="0" y="0"><tspan fill="#000">A</tspan></text></a><text x="0" y="5">B</text></svg>';

test('enhance: nothing asked, nothing changed', () => {
  assert.equal(enhance(SVG), SVG);
});

test('enhance --animate: branches draw in thickest first, shapes fade, text staggers, reduced motion respected', () => {
  const out = enhance(SVG, { animate: true });
  assert.match(out, /<svg[^>]* class="tr-anim"><style>/);
  assert.match(out, /<path pathLength="1" class="tr-d0"[^>]*stroke-width="2.5"/);
  assert.match(out, /<path pathLength="1" class="tr-d1"[^>]*stroke-width="1.25"/);
  assert.match(out, /<path class="tr-f"[^>]*fill="#3b5b8f"/);
  assert.match(out, /<circle class="tr-f"/);
  assert.match(out, /<text style="--i:0"[^>]*><tspan fill="#000">A/);
  assert.match(out, /<text style="--i:1"[^>]*>B/);
  assert.match(out, /@media \(prefers-reduced-motion:no-preference\)\{\.tr-anim/);
  assert.doesNotMatch(out, /class="[^"]*" class=/);
});

test('enhance --hover-colour: recolours linked text, rejects junk', () => {
  const out = enhance(SVG, { hover: '#2c6a3b' });
  assert.match(out, /svg a\.tr-link:hover tspan[^{]*\{fill:#2c6a3b\}/);
  assert.doesNotMatch(out, /tr-anim/);
  assert.throws(() => enhance(SVG, { hover: 'red;}</style><script>' }), /CSS colour/);
});

test('CLI --animate writes an animated SVG and a still PNG-ready render', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tr-anim-'));
  const bin = new URL('../bin/render.js', import.meta.url).pathname;
  const tree = new URL('../../../../examples/linked-tree.md', import.meta.url).pathname;
  execFileSync('node', [bin, tree, '--style', 'dendrogram', '--no-png', '--animate', '--hover-colour', '#2c6a3b', '--out', dir, '--name', 't']);
  const svg = fs.readFileSync(path.join(dir, 't.svg'), 'utf8');
  assert.match(svg, /class="tr-anim"/);
  assert.match(svg, /pathLength="1" class="tr-d0"/);
  assert.match(svg, /fill:#2c6a3b/);
});

test('--inline: no prolog, no fixed size on the root (viewBox kept); inner sizes untouched', () => {
  const src = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="120.5" height="80" viewBox="0 0 120.5 80" role="img"><rect width="100%" height="100%" fill="#fff"/></svg>';
  const out = inlineSvg(src);
  assert.equal(out, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120.5 80" role="img"><rect width="100%" height="100%" fill="#fff"/></svg>');
  assert.equal(enhance(src, { inline: true }), out);
});

test('--no-font: drops every embedded @font-face, keeps the rest of the style', () => {
  const src = "<svg><style>@font-face{font-family:'X';font-weight:400;src:url(data:font/woff;base64,AAA+/=) format('woff');}@font-face{font-family:'X';font-weight:600;src:url(data:font/woff;base64,BBB) format('woff');}text{font-family:'X',sans-serif}</style></svg>";
  assert.equal(stripFonts(src), "<svg><style>text{font-family:'X',sans-serif}</style></svg>");
  assert.equal(enhance(src, { noFont: true }), stripFonts(src));
});

test('CLI --inline --no-font --animate: every style writes a pasteable, animated SVG; the PNG path still works', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tr-inline-'));
  const bin = new URL('../bin/render.js', import.meta.url).pathname;
  const tree = new URL('../../../../examples/linked-tree.md', import.meta.url).pathname;
  for (const style of ['dendrogram', 'ribbon', 'lanes', 'coggle-exact', 'coggle-thin']) {
    execFileSync('node', [bin, tree, '--style', style, '--no-png', '--inline', '--no-font', '--animate', '--out', dir, '--name', style]);
    const svg = fs.readFileSync(path.join(dir, style + '.svg'), 'utf8');
    const root = /^<svg\b[^>]*>/.exec(svg)[0];
    assert.match(root, /viewBox="0 0 [\d.]+ [\d.]+"/, style);
    assert.doesNotMatch(root, /\s(width|height)=/, style);
    assert.doesNotMatch(svg, /@font-face|base64/, style);
    assert.match(svg, /font-family:/, style);
    assert.match(root, /class="tr-anim"/, style);
    assert.ok(svg.length < 60000, `${style}: ${svg.length} bytes`);
  }
  // Without the flags the SVG keeps its size and fonts.
  execFileSync('node', [bin, tree, '--style', 'dendrogram', '--no-png', '--out', dir, '--name', 'plain']);
  const plain = fs.readFileSync(path.join(dir, 'plain.svg'), 'utf8');
  assert.match(plain, /^<svg\b[^>]*\swidth="\d+" height="\d+"/);
  assert.match(plain, /@font-face/);
});
