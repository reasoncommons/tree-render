// web/shims/path.js: the bits of node:path (POSIX) the render path uses, for the browser build.
function norm(p) {
  const abs = p.startsWith('/'), out = [];
  for (const s of p.split('/')) { if (!s || s === '.') continue; if (s === '..') { if (out.length && out[out.length - 1] !== '..') out.pop(); else if (!abs) out.push('..'); } else out.push(s); }
  return (abs ? '/' : '') + out.join('/') || (abs ? '/' : '.');
}
export const join = (...a) => norm(a.filter(Boolean).join('/'));
export function resolve(...a) {
  let p = '';
  for (const s of a) { if (!s) continue; p = s.startsWith('/') ? s : p + '/' + s; }
  return norm(p.startsWith('/') ? p : '/' + p);
}
export function dirname(p) { const i = p.replace(/\/+$/, '').lastIndexOf('/'); return i < 0 ? '.' : i === 0 ? '/' : p.slice(0, i); }
export const basename = (p, ext) => { const b = p.replace(/\/+$/, '').split('/').pop(); return ext && b.endsWith(ext) ? b.slice(0, -ext.length) : b; };
export function extname(p) { const b = basename(p), i = b.lastIndexOf('.'); return i > 0 ? b.slice(i) : ''; }
export const sep = '/';
export default { join, resolve, dirname, basename, extname, sep };
