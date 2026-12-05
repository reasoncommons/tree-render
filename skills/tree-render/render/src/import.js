// import.js: any tree text we can read → the parsed tree (parse.js). Pure (no Node APIs): the CLI and the browser
// page both use it. Formats: canonical JSON (starts "{"), Markdown bullets, FreeMind / Coggle .mm XML, and a plain
// indented outline (Coggle's text export: one node per line, nested by tabs or spaces).
// .mm and outlines are converted to Markdown bullets first and then parsed, so a "**bold lead**" keeps working.
import { parse } from './parse.js';

// 'json' | 'mm' | 'markdown' | 'outline'.
export function detectFormat(text, filename = '') {
  const s = String(text).replace(/^\uFEFF/, '');
  if (/^\s*\{/.test(s)) return 'json';
  if ((/\.mm$/i.test(filename) && /^\s*</.test(s)) || /^\s*(<\?xml[\s\S]*?\?>\s*)?(<!--[\s\S]*?-->\s*)*<map[\s>]/.test(s)) return 'mm';
  if (/^\s*-\s+\S/m.test(s)) return 'markdown';
  return 'outline';
}

// The text as Markdown bullets (unchanged for Markdown and JSON). In .mm and outline text (Coggle's node text is
// Markdown) an image "![alt](url)" is dropped, or becomes its alt text in a node that is only an image; parse()
// reduces links and keeps the **bold** lead.
const IMG = /!\[([^\]]*)\]\([^)]*\)/g;
export function toMarkdown(text, filename = '') {
  const f = detectFormat(text, filename);
  const images = (s) => s.replace(/^(\s*- )(.*)$/gm, (m, b, t) => {
    const rest = t.replace(IMG, '').replace(/\s+/g, ' ').trim();
    return rest === t ? m : b + (rest || t.replace(IMG, '$1').trim() || '(image)');
  });
  return f === 'mm' ? images(mmToMarkdown(text)) : f === 'outline' ? images(outlineToMarkdown(text)) : String(text);
}

export function toTree(text, filename = '') {
  return importTree(text, filename).tree;
}

// { tree, format, markdown, warnings }: warnings say what was read but not drawn (top-level items after the first,
// which parse() ignores). `markdown` is the text as Markdown bullets (the JSON as given, for JSON).
export function importTree(text, filename = '') {
  const s = String(text).replace(/^\uFEFF/, '');
  const format = detectFormat(s, filename), markdown = toMarkdown(s, filename);
  const tree = parse(markdown), warnings = [];
  if (format !== 'json') {
    const bullets = markdown.split(/\r?\n/).map(l => /^(\s*)-\s+(.*)$/.exec(l)).filter(m => m && !/^A:\s*/.test(m[2])).map(m => m[1].replace(/\t/g, '  ').length);
    const top = bullets.length ? bullets.filter(i => i === Math.min(...bullets)).length : 0;
    if (top > 1) warnings.push(`${top - 1} more top-level item${top > 2 ? 's' : ''} after the root ${top > 2 ? 'were' : 'was'} ignored (a tree has one root)`);
  }
  return { tree, format, markdown, warnings };
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1); try { return String.fromCodePoint(n); } catch { return m; } }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

// XML → a flat token list: { open: name, attrs, self } | { close: name } | { text }. Comments, <?...?>, <!...> and
// CDATA are skipped or kept as text; quoted attribute values may hold ">".
function tokens(xml) {
  const out = [];
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][\s\S]*?>|<\/\s*([\w:.-]+)\s*>|<([\w:.-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(xml))) {
    if (m[1] != null) out.push({ text: m[1] });
    else if (m[2]) out.push({ close: m[2] });
    else if (m[3]) {
      const attrs = {};
      for (const a of m[4].matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) attrs[a[1].toUpperCase()] = decodeEntities(a[3] ?? a[4]);
      out.push({ open: m[3], attrs, self: m[5] === '/' });
    } else if (m[6]) out.push({ text: decodeEntities(m[6]) });
  }
  return out;
}

const oneLine = (s) => s.replace(/\s+/g, ' ').trim();

// FreeMind / Coggle .mm: nested <node TEXT="..."> elements; the first top-level node is the root (any others are
// written out too, and parse() ignores them). Newlines in TEXT
// become spaces; POSITION, <edge>, <font> and other children are ignored. A node with no TEXT takes the text of its
// <richcontent TYPE="NODE"> (tags stripped).
export function mmToMarkdown(xml) {
  const lines = [];
  const stack = []; // open <node>s: { line index, depth }
  let rich = null; // collecting a richcontent's text: { node, depth (element nesting inside it), text }
  for (const t of tokens(String(xml))) {
    if (rich) {
      if (t.open && !t.self) rich.depth++;
      else if (t.close) { if (rich.depth-- === 0) { if (!rich.node.text) rich.node.text = oneLine(rich.text); rich = null; } }
      else if (t.text) rich.text += ' ' + t.text;
      continue;
    }
    if (t.open === 'node') {
      const n = { depth: stack.length, text: oneLine(t.attrs.TEXT ?? '') };
      lines.push(n);
      if (!t.self) stack.push(n);
    } else if (t.close === 'node') stack.pop();
    else if (t.open === 'richcontent' && !t.self && stack.length && (t.attrs.TYPE || 'NODE').toUpperCase() === 'NODE') {
      rich = { node: stack[stack.length - 1], depth: 0, text: '' };
    }
  }
  return lines.map(n => '  '.repeat(n.depth) + '- ' + (n.text || '(empty)')).join('\n') + '\n';
}

// A plain indented outline: one node per line, nested by indentation (tabs or spaces, any consistent width), bare or
// with a list marker ("*", "+", "-", "1." or "1)"), which is dropped. A first line "# Title" is kept as the title.
export function outlineToMarkdown(text) {
  const out = [], stack = [];
  for (const raw of String(text).split(/\r?\n/)) {
    if (!raw.trim()) continue;
    if (!out.length && !stack.length && /^#\s+/.test(raw)) { out.push(raw.trim(), ''); continue; }
    const indent = /^\s*/.exec(raw)[0].replace(/\t/g, '    ').length;
    while (stack.length && stack[stack.length - 1] >= indent) stack.pop();
    out.push('  '.repeat(stack.length) + '- ' + raw.trim().replace(/^([*+-]|\d+[.)])\s+/, ''));
    stack.push(indent);
  }
  return out.join('\n') + '\n';
}
