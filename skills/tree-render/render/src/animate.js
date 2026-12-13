// animate.js: make a rendered SVG draw itself in (--animate), and recolour links on hover (--hover-colour).
// A post-process on the finished SVG, so it works for every style: the PNG is made from the static SVG first.
//
// --animate: stroked branches draw in, thickest first (pathLength="1" plus a dash offset), filled shapes and dots
// fade in, then each line of text fades in, in document order (root first). All CSS in one <style>, with every
// animation inside prefers-reduced-motion: no-preference, so readers who ask for less motion see the still tree.
// Animations run when the SVG is opened directly, inlined in a page or used as an <img>.
//
// --inline: an SVG ready to paste into a page: no XML prolog and no fixed width/height on the root (the viewBox
// stays, so it scales to its container). --no-font: drops the embedded @font-face, for a page that loads the font.

const ESC = (s) => String(s).replace(/[<>"&]/g, '');
// Adds class c to an opening tag (merging with a class it already has).
const addClass = (tag, c, extra = '') => /\bclass="/.test(tag) ? tag.replace(/\bclass="/, `${extra}class="${c} `) : tag.replace(/^<(\w+)/, `<$1${extra ? ' ' + extra.trim() : ''} class="${c}"`);

// Stroke widths of the stroked-only paths, thickest first (one draw-in tier each, at most three).
function strokeTiers(svg) {
  const ws = new Set();
  for (const m of svg.matchAll(/<path\b[^>]*\bfill="none"[^>]*>/g)) {
    const w = /\bstroke-width="([\d.]+)"/.exec(m[0]);
    if (w && !/\bstroke="none"/.test(m[0])) ws.add(+w[1]);
  }
  return [...ws].sort((a, b) => b - a).slice(0, 3);
}

function css({ animate, hover, step }) {
  const out = [];
  if (hover) out.push(`svg a.tr-link:hover text,svg a.tr-link:focus text{text-decoration:none}svg a.tr-link:hover tspan,svg a.tr-link:focus tspan{fill:${ESC(hover)}}`);
  if (animate) {
    out.push('@keyframes tr-draw{to{stroke-dashoffset:0}}@keyframes tr-in{from{opacity:0}to{opacity:1}}@keyframes tr-text{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}');
    const m = [
      '.tr-anim .tr-d0,.tr-anim .tr-d1,.tr-anim .tr-d2{stroke-dasharray:1;stroke-dashoffset:1}',
      '.tr-anim .tr-d0{animation:tr-draw 1.5s cubic-bezier(.5,0,.2,1) .25s forwards}',
      '.tr-anim .tr-d1{animation:tr-draw 1.2s ease-out 1.5s forwards}',
      '.tr-anim .tr-d2{animation:tr-draw 1s ease-out 2.2s forwards}',
      '.tr-anim .tr-f{opacity:0;animation:tr-in .9s ease-out .25s forwards}',
      `.tr-anim text{opacity:0;transform-box:fill-box;animation:tr-text .5s ease-out forwards;animation-delay:calc(.9s + var(--i,0) * ${step}ms)}`,
    ];
    out.push(`@media (prefers-reduced-motion:no-preference){${m.join('')}}`);
  }
  return out.join('');
}

// The root <svg> without its width and height (viewBox only), and no XML prolog or doctype before it.
export function inlineSvg(svg) {
  return svg.replace(/^\s*(<\?xml[^>]*\?>\s*)?(<!DOCTYPE[^>]*>\s*)?/i, '').replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\s(width|height)="[^"]*"/g, ''));
}

// Without the embedded fonts (base64 has no "}", so a face ends at the first one).
export const stripFonts = (svg) => svg.replace(/@font-face\s*\{[^}]*\}/g, '');

// svg: a tree-render SVG. opts: { animate: boolean, hover: CSS colour or null, inline: boolean, noFont: boolean }.
// Returns the new SVG text.
export function enhance(svg, { animate = false, hover = null, inline = false, noFont = false } = {}) {
  if (inline) svg = inlineSvg(svg);
  if (noFont) svg = stripFonts(svg);
  if (!animate && !hover) return svg;
  if (hover && !/^(#[0-9a-f]{3,8}|[a-z]+|rgba?\([\d\s.,%]+\))$/i.test(hover)) throw new Error(`--hover-colour takes a CSS colour such as #2c6a3b, not "${hover}"`);
  let out = svg;
  let step = 45;
  if (animate) {
    const tiers = strokeTiers(out);
    out = out.replace(/<path\b[^>]*>/g, (tag) => {
      if (/\bfill="none"/.test(tag)) {
        const w = /\bstroke-width="([\d.]+)"/.exec(tag);
        const t = w ? tiers.indexOf(+w[1]) : -1;
        return t < 0 ? tag : addClass(tag, `tr-d${t}`, 'pathLength="1" ');
      }
      return addClass(tag, 'tr-f');
    });
    out = out.replace(/<circle\b[^>]*>/g, (tag) => addClass(tag, 'tr-f'));
    let i = 0;
    out = out.replace(/<text\b/g, () => `<text style="--i:${i++}"`);
    step = Math.max(12, Math.min(45, Math.round(1800 / Math.max(i, 1))));
  }
  const style = `<style>${css({ animate, hover, step })}</style>`;
  // Class on the root <svg>, and the style first inside it (after any <title>/<desc> is fine too).
  out = out.replace(/<svg\b([^>]*)>/, (m, attrs) => {
    const a = animate ? (/\bclass="/.test(attrs) ? attrs.replace(/\bclass="/, 'class="tr-anim ') : attrs + ' class="tr-anim"') : attrs;
    return `<svg${a}>${style}`;
  });
  return out;
}
