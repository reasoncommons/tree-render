// links.js: node links (TREE-FORMAT.md "Links"). A node with a `url` has its label wrapped in an SVG <a> (href and
// xlink:href, target _top so a click inside an <object> opens in the page), with a transparent hit rect over the
// label so the gaps between words and lines are clickable too, a <title> tooltip and an underline on hover.
// Nothing here changes how the label looks until it is hovered; a tree without links renders exactly as before.

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n2 = (v) => +(+v).toFixed(2);

// A Markdown link: [text](destination), the destination holding at most one level of parentheses (as Wikipedia
// URLs do). parse.js clean() uses the same pattern to reduce links to their text, so what is stripped and what is
// linked agree. Group 1: the text; group 2: the destination (url, <url>, url "title").
export const LINK_SRC = String.raw`\[([^\]]+)\]\(((?:[^()]|\([^()]*\))*)\)`;

// The first Markdown link's URL in s ([text](url), [text](<url>) or [text](url "title")), or null. Images
// (![alt](src)) are not links.
export function firstLink(s) {
  for (const m of String(s).matchAll(new RegExp(LINK_SRC, 'g'))) {
    if (m.index > 0 && s[m.index - 1] === '!') continue;
    const dest = m[2].trim().replace(/\s+"[^"]*"$/, '').replace(/^<(.*)>$/, '$1').trim();
    if (/\s/.test(dest)) return null; // not a URL we can use
    return safeUrl(dest);
  }
  return null;
}

// A URL fit to put in an href: trimmed, no control characters (illegal in XML), and never a script or data URL.
// null for anything else.
export function safeUrl(u) {
  if (typeof u !== 'string') return null;
  const s = u.trim();
  if (!s || /[\u0000-\u001f\u007f]/.test(s) || /^(javascript|vbscript|data):/i.test(s.replace(/\s/g, ''))) return null;
  return s;
}

// Does any node in the tree (a parsed node or a layout record with .node) carry a url?
export const hasLinks = (n) => !!n && (!!(n.url || n.node?.url) || (n.children || []).some(hasLinks));

// The xlink namespace for the root <svg> (only when the tree has links, so link-free output is unchanged).
export const XLINK_NS = ' xmlns:xlink="http://www.w3.org/1999/xlink"';

// Hover and focus style for linked labels.
export const LINK_CSS = 'a.tr-link{cursor:pointer}a.tr-link:hover text,a.tr-link:focus text{text-decoration:underline}';

// Opening of a link around a label: the <a>, its tooltip, and a transparent hit rect over box { x, y, w, h }.
// Close it with LINK_END.
export function linkStart(url, box, tip = url) {
  const u = esc(url);
  const hit = box ? `<rect class="tr-hit" x="${n2(box.x)}" y="${n2(box.y)}" width="${n2(box.w)}" height="${n2(box.h)}" fill="#fff" fill-opacity="0"/>` : '';
  return `<a class="tr-link" href="${u}" xlink:href="${u}" target="_top"><title>${esc(tip)}</title>${hit}`;
}
export const LINK_END = '</a>';
