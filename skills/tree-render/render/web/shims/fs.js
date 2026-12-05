// web/shims/fs.js: node:fs for the browser build. The render path only reads font files (by path, under fonts/) and
// writes output; here a read returns the font's bytes from the map the build inlines (keyed by file basename) and
// writes do nothing.
import FONTS from 'tree-render:fonts';

// Bytes that also answer .toString('base64') with the inlined string, as a Node Buffer would.
class Bytes extends Uint8Array {
  toString(enc) { return enc === 'base64' ? this.b64 : new TextDecoder().decode(this); }
}
const cache = new Map();
const base = (p) => String(p).split(/[\\/]/).pop();

export function readFileSync(p, enc) {
  const name = base(p);
  if (!(name in FONTS)) { const e = new Error(`ENOENT: no such file (browser build), ${p}`); e.code = 'ENOENT'; throw e; }
  let b = cache.get(name);
  if (!b) {
    const bin = atob(FONTS[name]);
    b = new Bytes(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    b.b64 = FONTS[name];
    cache.set(name, b);
  }
  return enc ? b.toString(enc) : b;
}
export const existsSync = (p) => base(p) in FONTS;
export function writeFileSync() {}
export function mkdirSync() {}
export default { readFileSync, existsSync, writeFileSync, mkdirSync };
