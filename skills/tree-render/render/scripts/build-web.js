#!/usr/bin/env node
// build-web.js (npm run build:web): the browser page, one self-contained file at out/web/index.html that works from
// file:// with no network. esbuild bundles web/app.js with the render path (src/coggle, src/styles2), swaps node:fs,
// node:path and node:url for the small shims in web/shims/, stubs out the PNG scripts, and inlines every font in
// ../fonts (base64, about 2 MB) and the example tree. Also writes out/web/render.mjs, web/render.js bundled the same
// way as an ES module, so the tests can check under Node that the page's SVG is byte-identical to the CLI's.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web');
const FONT_DIR = path.resolve(ROOT, '..', 'fonts');
const EXAMPLE = path.resolve(ROOT, '..', '..', '..', 'examples', 'speed-of-wisdom.md');
export const OUT = path.join(ROOT, 'out', 'web');

// node:fs/path/url → web/shims; scripts/png*.js → an empty module; two virtual modules: the fonts (basename →
// base64) and the example tree's text.
const browser = {
  name: 'tree-render-browser',
  setup(b) {
    b.onResolve({ filter: /^(node:)?(fs|path|url)$/ }, (a) => ({ path: path.join(WEB, 'shims', a.path.replace(/^node:/, '') + '.js') }));
    b.onResolve({ filter: /scripts\/png(-resvg)?\.js$/ }, () => ({ path: path.join(WEB, 'shims', 'empty.js') }));
    b.onResolve({ filter: /^tree-render:(fonts|example)$/ }, (a) => ({ path: a.path, namespace: 'tree-render' }));
    b.onLoad({ filter: /.*/, namespace: 'tree-render' }, (a) => {
      if (a.path === 'tree-render:example') return { contents: fs.readFileSync(EXAMPLE, 'utf8'), loader: 'text' };
      const fonts = Object.fromEntries(fs.readdirSync(FONT_DIR).filter(f => /\.(woff2?|ttf|otf)$/i.test(f)).sort().map(f => [f, fs.readFileSync(path.join(FONT_DIR, f)).toString('base64')]));
      return { contents: 'export default ' + JSON.stringify(fonts), loader: 'js', watchFiles: Object.keys(fonts).map(f => path.join(FONT_DIR, f)) };
    });
  },
};
const common = { bundle: true, platform: 'browser', target: 'es2022', plugins: [browser], logLevel: 'warning', legalComments: 'none' };

export async function buildWeb() {
  fs.mkdirSync(OUT, { recursive: true });
  const app = await esbuild.build({ ...common, entryPoints: [path.join(WEB, 'app.js')], format: 'iife', minify: true, write: false, define: { 'import.meta.url': '"file:///tree-render/src/module.js"' } });
  const js = app.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1');
  const tpl = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  if (!tpl.includes('<script>/* app */</script>')) throw new Error('web/index.html: no <script>/* app */</script> placeholder');
  const html = tpl.replace('<script>/* app */</script>', () => `<script>${js}</script>`);
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  await esbuild.build({ ...common, entryPoints: [path.join(WEB, 'render.js')], format: 'esm', outfile: path.join(OUT, 'render.mjs') });
  return { html: path.join(OUT, 'index.html'), module: path.join(OUT, 'render.mjs'), bytes: Buffer.byteLength(html) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = await buildWeb();
  console.log(`${path.relative(process.cwd(), r.html)}  ${(r.bytes / 1e6).toFixed(2)} MB`);
}
