#!/usr/bin/env node
// snippet.mjs: print the HTML for a tree with logos and a share menu, to paste into a page that loads
// tree-share.css and tree-share.js. Usage:
//   node share/snippet.mjs --svg tree.svg --img /img/tree.png --url https://example.org/page \
//     --title "Share title" --text "Share text" [--logo /img/a.png|Name|https://a.org ...] [--name file.png]
// --img: a PNG of the tree to copy, download and share (tree-render writes one next to the SVG).
import fs from 'node:fs';
const PATHS = {"linkedin": "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z", "bluesky": "M5.202 2.857C7.954 4.922 10.913 9.11 12 11.358c1.087-2.247 4.046-6.436 6.798-8.501C20.783 1.366 24 .213 24 3.883c0 .732-.42 6.156-.667 7.037-.856 3.061-3.978 3.842-6.755 3.37 4.854.826 6.089 3.562 3.422 6.299-5.065 5.196-7.28-1.304-7.847-2.97-.104-.305-.152-.448-.153-.327 0-.121-.05.022-.153.327-.568 1.666-2.782 8.166-7.847 2.97-2.667-2.737-1.432-5.473 3.422-6.3-2.777.473-5.899-.308-6.755-3.369C.42 10.04 0 4.615 0 3.883c0-3.67 3.217-2.517 5.202-1.026", "x": "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z", "facebook": "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z", "whatsapp": "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"};

const args = process.argv.slice(2), o = { logo: [] };
for (let i = 0; i < args.length; i++) {
  const k = args[i].replace(/^--/, ''), v = args[++i];
  if (v == null) { console.error(`--${k} needs a value`); process.exit(2); }
  if (k === 'logo') o.logo.push(v); else o[k] = v;
}
if (!o.svg || !o.img || !o.url) { console.error('need --svg, --img and --url (see the top of this file)'); process.exit(2); }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const q = encodeURIComponent;
const svg = fs.readFileSync(o.svg, 'utf8').replace(/<\?xml[^>]*>\s*/, '');
const title = o.title || '', text = o.text || title, name = o.name || 'tree.png';
const stroke = (d, w = 16) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ico = svg => `<i class="tr-ico">${svg}</i>`;
const fill = d => `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor"><path d="${d}"/></svg>`;
const I = {
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/>', // Lucide icons (ISC), as in Substack's share menu
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
};
const social = [
  ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${q(o.url)}`, 'linkedin'],
  ['Bluesky', `https://bsky.app/intent/compose?text=${q(text + ' ' + o.url)}`, 'bluesky'],
  ['X', `https://twitter.com/intent/tweet?text=${q(text)}&amp;url=${q(o.url)}`, 'x'],
  ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${q(o.url)}`, 'facebook'],
  ['WhatsApp', `https://wa.me/?text=${q(text + ' ' + o.url)}`, 'whatsapp'],
];
const logos = o.logo.map(l => { const [src, alt = '', href = ''] = l.split('|'); const img = `<img src="${esc(src)}" alt="${esc(alt)}" />`; return href ? `<a href="${esc(href)}">${img}</a>` : `<a>${img}</a>`; });
const menu = [
  `<button type="button" class="tr-js-native" data-act="native">${ico(stroke(I.share))}<span>Share…</span></button>`,
  `<button type="button" class="tr-js-only" data-act="copy-link">${ico(stroke(I.link))}<span>Copy link</span></button>`,
  `<button type="button" class="tr-js-only" data-act="copy-image">${ico(stroke(I.image))}<span>Copy image</span></button>`,
  `<button type="button" class="tr-js-only" data-act="download">${ico(stroke(I.down))}<span>Download image</span></button>`,
  '<hr class="tr-js-only" />',
  ...social.map(([n, h, k]) => `<a href="${h}" target="_blank" rel="noopener">${ico(fill(PATHS[k]))}<span>Share to ${n}</span></a>`),
  `<a href="mailto:?subject=${q(title)}&amp;body=${q(text + '\n\n' + o.url)}">${ico(stroke(I.mail))}<span>Email</span></a>`,
];
// No blank lines, so the block also survives Markdown pages that allow raw HTML.
process.stdout.write([
  '<figure class="tr-figure">',
  svg.split('\n').filter(l => l.trim()).join('\n'),
  '<div class="tr-credit">',
  ...logos,
  `<details class="tr-share" data-url="${esc(o.url)}" data-img="${esc(o.img)}" data-name="${esc(name)}" data-title="${esc(title)}" data-text="${esc(text)}">`,
  `<summary aria-label="Share" title="Share">${stroke(I.share, 14)}</summary>`,
  '<div class="tr-share-menu">', ...menu, '</div>',
  '</details>',
  '</div>',
  '</figure>',
].join('\n') + '\n');
