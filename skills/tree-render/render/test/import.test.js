// import.js: format detection, FreeMind / Coggle .mm, plain outlines, and JSON / Markdown passing through to parse().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, toJSON } from '../src/parse.js';
import { detectFormat, toTree, importTree, mmToMarkdown, outlineToMarkdown, decodeEntities } from '../src/import.js';
import { readExample, readFixture } from './helpers.js';

const MM = readFixture('coggle-export.mm');
const OUTLINE = readFixture('coggle-export-outline.txt');

test('detectFormat: json, mm (by content or file name), markdown, outline', () => {
  assert.equal(detectFormat('{"root":{}}'), 'json');
  assert.equal(detectFormat(MM), 'mm');
  assert.equal(detectFormat('<map version="0.9.0"><node TEXT="a"/></map>'), 'mm');
  assert.equal(detectFormat('\n  <!-- c -->\n<map>'), 'mm');
  assert.equal(detectFormat('<whatever', 'tree.MM'), 'mm');
  assert.equal(detectFormat('- a .mm file already turned into Markdown', 'tree.mm'), 'markdown');
  assert.equal(detectFormat(readExample('speed-of-wisdom.md')), 'markdown');
  assert.equal(detectFormat(OUTLINE), 'outline');
  assert.equal(detectFormat('Root\n  * one\n  * two'), 'outline');
});

test('JSON and Markdown pass through unchanged: toTree equals parse', () => {
  const md = readExample('speed-of-wisdom.md');
  assert.deepEqual(toTree(md), parse(md));
  const json = JSON.stringify(toJSON(parse(md)));
  assert.deepEqual(toTree(json), parse(json));
  assert.deepEqual(toTree(readFixture('coggle-web3-eval.json')), parse(readFixture('coggle-web3-eval.json')));
  assert.deepEqual(importTree(md).warnings, []);
});

test('decodeEntities: named and numeric (decimal and hex)', () => {
  assert.equal(decodeEntities('a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos; &#10;&#xa;&#233;&#x1F333;'), 'a & b <c> "d" \'e\' \n\né🌳');
  assert.equal(decodeEntities('&bogus; &#xZZ;'), '&bogus; &#xZZ;');
});

test('.mm: Coggle export → tree with leads, entities, line breaks, links and images handled', () => {
  const { tree, format, warnings } = importTree(MM, 'coggle-export.mm');
  assert.equal(format, 'mm');
  const r = tree.root;
  assert.equal(r.text, 'Should we build a shared tree library?');
  assert.deepEqual(r.children.map(c => c.lead), ['Users want it', 'Costs are small', 'So build it,']);
  assert.equal(r.children[0].text, 'Users want it & keep asking for one.');
  assert.deepEqual(r.children[0].children.map(c => c.text), ['Three teams copy the same "tree" code.', 'Support requests doubled this year.']);
  assert.deepEqual(r.children[1].children.map(c => c.text), ['One engineer for <6 weeks (estimate).', 'Fonts and layout already exist.']);
  assert.deepEqual(r.children[2].children.map(c => c.text), ['Ship the five current styles only.', 'Café test: can a newcomer use it in 5 minutes?']);
  // The second top-level node is not drawn, and says so.
  assert.deepEqual(warnings, ['1 more top-level item after the root was ignored (a tree has one root)']);
});

test('.mm: richcontent fills a node with no TEXT; edge, font and nested elements are ignored; image-only node keeps its alt', () => {
  const md = mmToMarkdown('<map><node TEXT="R"><node ID="x"><edge COLOR="#f00"/><richcontent TYPE="NOTE"><p>a note</p></richcontent><richcontent TYPE="NODE"><html><body><p>Rich <i>one</i></p><p>two</p></body></html></richcontent></node><node TEXT="a &gt; b"/></node></map>');
  assert.equal(md, '- R\n  - Rich one two\n  - a > b\n');
  assert.equal(toTree('<map><node TEXT="R"><node TEXT="![A diagram](http://x/y.png)"/></node></map>').root.children[0].text, 'A diagram');
});

test('.mm: an attribute value may hold ">", and comments and the XML declaration are skipped', () => {
  assert.equal(mmToMarkdown('<?xml version="1.0"?><!-- <node TEXT="no"/> --><map><node TEXT="x > y"><node TEXT=\'single\'/></node></map>'), '- x > y\n  - single\n');
});

test('outline: tabs or spaces, bare lines or list markers, leads kept', () => {
  const t = toTree(OUTLINE);
  assert.equal(t.root.text, 'Should we build a shared tree library?');
  assert.deepEqual(t.root.children.map(c => c.lead), ['Users want it', 'Costs are small', 'So build it,']);
  assert.equal(t.root.children[0].children.length, 2);
  assert.equal(outlineToMarkdown('# Title\nRoot\n    * **One** a\n        + x\n    1. Two\n    2) Three'), '# Title\n\n- Root\n  - **One** a\n    - x\n  - Two\n  - Three\n');
  assert.equal(toTree('# Title\nRoot\n  a').title, 'Title');
});

test('outline: several top-level lines → the first is the root, with a warning', () => {
  const { tree, warnings } = importTree('A\n  a1\nB\nC');
  assert.equal(tree.root.text, 'A');
  assert.deepEqual(warnings, ['2 more top-level items after the root were ignored (a tree has one root)']);
});

test('nothing to read: no root, no throw', () => {
  assert.equal(toTree('').root, null);
  assert.equal(toTree('<map></map>').root, null);
});

test('CLI reads a .mm file and prints the ignored top-level node on stderr', async () => {
  const { spawnSync } = await import('node:child_process');
  const { default: fs } = await import('node:fs');
  const { default: os } = await import('node:os');
  const { default: path } = await import('node:path');
  const { here, FIXTURES } = await import('./helpers.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tree-render-import-'));
  const r = spawnSync(process.execPath, [path.join(here, '..', 'bin', 'render.js'), path.join(FIXTURES, 'coggle-export.mm'), '--no-png', '--out', dir], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /coggle-export\.svg {2}style ribbon/);
  assert.match(r.stderr, /1 more top-level item after the root was ignored/);
  assert.match(fs.readFileSync(path.join(dir, 'coggle-export.svg'), 'utf8'), /Users want it/);
  fs.rmSync(dir, { recursive: true, force: true });
});
