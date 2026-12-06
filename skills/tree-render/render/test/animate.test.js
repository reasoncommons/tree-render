import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { enhance } from '../src/animate.js';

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
