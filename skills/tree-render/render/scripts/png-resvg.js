// png-resvg.js: an SVG's PNG without a browser, drawn by resvg (the optional @resvg/resvg-js package).
// resvg does not read @font-face rules, so the fonts embedded in the SVG are unpacked to files and handed to it
// under the family and weight each rule declares. Text is shaped by resvg, not Chrome: positions can differ by a fraction of a pixel.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let lib;
function load() {
  if (lib === undefined) { try { lib = require('@resvg/resvg-js'); } catch { lib = null; } }
  return lib;
}
export const resvgAvailable = () => !!load();

// The fonts in an SVG's @font-face rules (data: URLs): [{ family, weight, data }], data an sfnt buffer named and
// weighted as the rule declares. resvg matches by the names inside the file, which need not be the rule's (the
// SemiBold of Bricolage Grotesque calls itself the Regular of "Bricolage Grotesque SemiBold").
export function embeddedFonts(svg) {
  const fonts = [];
  for (const [rule] of svg.matchAll(/@font-face\s*\{[^}]*\}/g)) {
    const family = /font-family:\s*['"]?([^;'"}]+)/.exec(rule), data = /url\(data:[^;,)]*;base64,([A-Za-z0-9+/=]+)\)/.exec(rule);
    if (!family || !data) continue;
    const w = /font-weight:\s*(\w+)/.exec(rule), weight = !w || w[1] === 'normal' ? 400 : w[1] === 'bold' ? 700 : +w[1];
    const b = Buffer.from(data[1], 'base64');
    if (b.toString('latin1', 0, 4) === 'wOF2') continue;
    fonts.push({ family: family[1].trim(), weight, data: renameFont(b, family[1].trim(), weight) });
  }
  return fonts;
}

// The tables of a TrueType or OpenType font, plain or packed as WOFF 1.0: { flavor, tables: [{ tag, data }] }.
function readTables(b) {
  const woff = b.toString('latin1', 0, 4) === 'wOFF';
  const n = b.readUInt16BE(woff ? 12 : 4), tables = [];
  for (let i = 0; i < n; i++) {
    if (woff) {
      const e = 44 + i * 20, offset = b.readUInt32BE(e + 4), compLength = b.readUInt32BE(e + 8), raw = b.subarray(offset, offset + compLength);
      tables.push({ tag: b.toString('latin1', e, e + 4), data: compLength < b.readUInt32BE(e + 12) ? zlib.inflateSync(raw) : raw });
    } else {
      const e = 12 + i * 16, offset = b.readUInt32BE(e + 8);
      tables.push({ tag: b.toString('latin1', e, e + 4), data: b.subarray(offset, offset + b.readUInt32BE(e + 12)) });
    }
  }
  return { flavor: b.subarray(woff ? 4 : 0, woff ? 8 : 4), tables };
}

function writeSfnt({ flavor, tables }) {
  const n = tables.length, pow = 2 ** Math.floor(Math.log2(n));
  const head = Buffer.alloc(12 + n * 16);
  flavor.copy(head);
  head.writeUInt16BE(n, 4); head.writeUInt16BE(pow * 16, 6); head.writeUInt16BE(Math.log2(pow), 8); head.writeUInt16BE(n * 16 - pow * 16, 10);
  const parts = [head];
  let at = head.length;
  tables.forEach((t, i) => {
    const e = 12 + i * 16, padded = Buffer.concat([t.data, Buffer.alloc((4 - t.data.length % 4) % 4)]);
    let sum = 0;
    for (let k = 0; k < padded.length; k += 4) sum = (sum + padded.readUInt32BE(k)) >>> 0;
    head.write(t.tag, e, 'latin1'); head.writeUInt32BE(sum, e + 4); head.writeUInt32BE(at, e + 8); head.writeUInt32BE(t.data.length, e + 12);
    parts.push(padded);
    at += padded.length;
  });
  return Buffer.concat(parts);
}

// WOFF 1.0 → the TrueType or OpenType font inside it.
export const woffToSfnt = (woff) => writeSfnt(readTables(woff));

// A copy of the font (sfnt or WOFF 1.0) whose name table says `family` and whose OS/2 weight is `weight`.
export function renameFont(font, family, weight) {
  const f = readTables(font);
  const names = [[1, family], [2, 'Regular'], [4, `${family} ${weight}`], [6, `${family}-${weight}`.replace(/[^A-Za-z0-9-]/g, '')]].map(([id, s]) => [id, Buffer.from(s, 'utf16le').swap16()]);
  const name = Buffer.alloc(6 + names.length * 12);
  name.writeUInt16BE(names.length, 2); name.writeUInt16BE(name.length, 4);
  let at = 0;
  names.forEach(([id, s], i) => {
    const e = 6 + i * 12;
    name.writeUInt16BE(3, e); name.writeUInt16BE(1, e + 2); name.writeUInt16BE(0x409, e + 4); name.writeUInt16BE(id, e + 6); name.writeUInt16BE(s.length, e + 8); name.writeUInt16BE(at, e + 10);
    at += s.length;
  });
  for (const t of f.tables) {
    if (t.tag === 'name') t.data = Buffer.concat([name, ...names.map(([, s]) => s)]);
    if (t.tag === 'OS/2') { t.data = Buffer.from(t.data); t.data.writeUInt16BE(weight, 4); }
  }
  return writeSfnt(f);
}

// SVG string → PNG `width` px wide (the height follows the SVG's own proportions).
export function svgToPngResvg(svg, { out, width }) {
  const { Resvg } = load();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tree-render-fonts-'));
  try {
    const fontFiles = embeddedFonts(svg).map((font, i) => { const f = path.join(dir, `font-${i}.ttf`); fs.writeFileSync(f, font.data); return f; });
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { fontFiles, loadSystemFonts: fontFiles.length === 0 } }).render().asPng();
    fs.writeFileSync(out, png);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  return out;
}
