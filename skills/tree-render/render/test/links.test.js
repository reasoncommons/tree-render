// Node links (TREE-FORMAT.md "Links"): a Markdown link in a bullet, or `url` in JSON, makes the node's label a link
// in every current style; the drawn text is unchanged, and a tree without links renders exactly as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, toJSON } from '../src/parse.js';
import { firstLink, safeUrl } from '../src/links.js';
import { createCoggleText } from '../src/coggle/text.js';
import { coggleLayout } from '../src/coggle/layout.js';
import { drawCoggle } from '../src/coggle/draw.js';
import { coggleStyle } from '../src/coggle/styles.js';
import { STYLE2_NAMES, drawStyle2 } from '../src/styles2/index.js';
import { readExample } from './helpers.js';

const MD = `# Links

- [How do I draw a tree?](https://example.org/root)
  - **[Decide the words,](https://example.org/lead?a=1&b=2)** then draw them.
    - [A linked leaf.](<https://example.org/leaf> "a title")
    - A plain leaf.
  - **Plain lead** with a [link later](https://example.org/later) and [another](https://example.org/second).
    - [Bad scheme](javascript:alert(1))
`;
const strip = (md) => md.replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1');
const anchors = (svg) => [...svg.matchAll(/<a class="tr-link" href="([^"]*)" xlink:href="([^"]*)" target="_top"><title>([^<]*)<\/title><rect class="tr-hit"[^>]*fill-opacity="0"\/>/g)];
// The SVG with the link markup taken out: what is painted.
const unlink = (svg) => svg.replace(/ xmlns:xlink="[^"]*"/, '').replace(/a\.tr-link[^<]*(?=<\/style>)/, '')
  .replace(/<a class="tr-link"[^>]*><title>[^<]*<\/title><rect class="tr-hit"[^>]*\/>\n?/g, '').replace(/<\/a>\n?/g, '');

test('parse: the first Markdown link in a bullet sets the node url; the text is still plain', () => {
  const { root } = parse(MD);
  assert.equal(root.text, 'How do I draw a tree?');
  assert.equal(root.url, 'https://example.org/root');
  const [a, b] = root.children;
  assert.equal(a.lead, 'Decide the words,');
  assert.equal(a.url, 'https://example.org/lead?a=1&b=2');
  assert.equal(a.children[0].url, 'https://example.org/leaf');
  assert.equal(a.children[0].text, 'A linked leaf.');
  assert.equal(a.children[1].url, undefined);
  assert.equal(b.text, 'Plain lead with a link later and another.');
  assert.equal(b.url, 'https://example.org/later');
  assert.equal(b.children[0].url, undefined, 'javascript: URLs are dropped');
  assert.equal(b.children[0].text, 'Bad scheme');
});

test('parse: an A: line with a link links nothing (answers are not drawn)', () => {
  const { root } = parse('- Root\n  - Q\n    - A: see [this](https://x.org)\n');
  assert.equal(root.children[0].url, undefined);
  assert.equal(root.children[0].answer, 'see this');
});

test('parse: JSON url round-trips; an explicit url wins over a link in the text; unsafe urls are dropped', () => {
  const t = parse(MD);
  const j = toJSON(t);
  assert.equal(j.root.url, 'https://example.org/root');
  assert.deepEqual(parse(j), t);
  const k = parse({ root: { text: 'Root', url: ' /docs/page#x ', children: [{ text: '[A](https://a.org)', url: 'https://b.org', children: [] }, { text: 'C', url: 'data:text/html,hi' }] } });
  assert.equal(k.root.url, '/docs/page#x');
  assert.equal(k.root.children[0].url, 'https://b.org');
  assert.equal(k.root.children[0].text, 'A');
  assert.equal(k.root.children[1].url, undefined);
});

test('firstLink and safeUrl', () => {
  assert.equal(firstLink('no link'), null);
  assert.equal(firstLink('see [x](https://x.org) and [y](https://y.org)'), 'https://x.org');
  assert.equal(firstLink('[Tree](https://en.wikipedia.org/wiki/Tree_(graph_theory)) here'), 'https://en.wikipedia.org/wiki/Tree_(graph_theory)');
  assert.equal(safeUrl('JavaScript:void(0)'), null);
  assert.equal(safeUrl(' java\tscript:x'), null);
  assert.equal(safeUrl('mailto:a@b.org'), 'mailto:a@b.org');
  assert.equal(safeUrl(''), null);
  assert.equal(safeUrl('http://x.org/\u0001'), null, 'control characters are illegal in XML');
  assert.equal(firstLink('![alt](https://x.org/i.png) and [y](https://y.org)'), 'https://y.org', 'images are not links');
  assert.equal(firstLink('[rel](/docs/page#q2)'), '/docs/page#q2');
  assert.equal(firstLink('[sp](<https://x.org/a b>)'), null);
});

const URLS = ['https://example.org/root', 'https://example.org/lead?a=1&amp;b=2', 'https://example.org/leaf', 'https://example.org/later'];

for (const style of ['coggle-exact', 'coggle-thin']) {
  test(`${style}: linked nodes are wrapped in <a> (href, xlink:href, target _top, title, hit rect); nothing else changes`, async () => {
    const S = coggleStyle(style), T = await createCoggleText(S.font);
    const draw = (md) => drawCoggle(coggleLayout(parse(md), T, { style: S }), { fontCSS: '', style: S });
    const linked = draw(MD), plain = draw(strip(MD));
    const as = anchors(linked);
    assert.deepEqual(as.map(m => m[1]), URLS);
    for (const m of as) { assert.equal(m[2], m[1]); assert.equal(m[3], m[1]); }
    assert.match(linked, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" xmlns:xlink="http:\/\/www.w3.org\/1999\/xlink"/);
    assert.match(linked, /a\.tr-link:hover text/);
    assert.doesNotMatch(plain, /<a |xlink|tr-link/);
    assert.equal(unlink(linked), plain);
  });
}

for (const style of STYLE2_NAMES) {
  test(`${style}: linked nodes are wrapped in <a>; nothing else changes`, () => {
    const linked = drawStyle2(parse(MD), style).toSVG(), plain = drawStyle2(parse(strip(MD)), style).toSVG();
    assert.deepEqual(anchors(linked).map(m => m[1]), URLS);
    assert.match(linked, /xmlns:xlink=/);
    assert.doesNotMatch(plain, /<a |xlink|tr-link/);
    assert.equal(unlink(linked), plain);
    const boxed = drawStyle2(parse(MD), style, { rootBox: true }).toSVG();
    assert.equal(anchors(boxed)[0][1], 'https://example.org/root', 'root link with the root box');
  });
}

test('a link-free example renders exactly as without link support (same SVG as its link-stripped parse)', async () => {
  const md = readExample('speed-of-wisdom.md');
  assert.doesNotMatch(md, /\]\(/);
  const S = coggleStyle('coggle-exact'), T = await createCoggleText(S.font);
  const svg = drawCoggle(coggleLayout(parse(md), T, { style: S }), { fontCSS: '', style: S });
  assert.doesNotMatch(svg, /<a |xlink|tr-link/);
  assert.doesNotMatch(drawStyle2(parse(md), 'ribbon').toSVG(), /<a |xlink|tr-link/);
});

test('examples/linked-tree.md has six links and renders them in coggle-exact', async () => {
  const tree = parse(readExample('linked-tree.md'));
  const T = await createCoggleText(coggleStyle('coggle-exact').font);
  const svg = drawCoggle(coggleLayout(tree, T), { fontCSS: '' });
  assert.equal(anchors(svg).length, 6);
});
