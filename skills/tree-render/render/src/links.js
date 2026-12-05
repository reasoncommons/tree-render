// links.js: node links (TREE-FORMAT.md "Links"). A node with a `url` has its label wrapped in an SVG <a> (href and
// xlink:href, target _top so a click inside an <object> opens in the page), with a transparent hit rect over the
// label so the gaps between words and lines are clickable too, a <title> tooltip and an underline on hover.
// Nothing here changes how the label looks until it is hovered; a tree without links renders exactly as before.

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n2 = (v) => +(+v).toFixed(2);

// The first Markdown link's URL in s ([text](url), [text](<url>) or [text](url "title"); the URL may hold one level
// of parentheses, as Wikipedia's do), or null.
export function firstLink(s) {
  const m = /\[[^\]]+\]\(\s*<?((?:[^()\s<>]|\([^()\s]*\))+)>?(?:\s+"[^"]*")?\s*\)/.exec(String(s));
  return m ? safeUrl(m[1]) : null;
}

// A URL fit to put in an href: trimmed, and never a script or data URL. null for anything else.
export function safeUrl(u) {
  if (typeof u !== 'string') return null;
  const s = u.trim();
  if (!s || /^(javascript|vbscript|data):/i.test(s.replace(/[\s\u0000-\u001f]/g, ''))) return null;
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
