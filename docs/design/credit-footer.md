# Credit footer for shared tree images

Agreed with Rufus on 2026-11-14 ("the design for the credits footer looks great"). Tree images travel on their own (shared, screenshotted, embedded), so the credit sits inside the image, not only in the page around it.

![The four questions with the credit footer](mockups/wise-questions-credit-footer.png)

## The pattern

- **A band under the tree**, about 68 px tall at 1x, on the same paper as the tree.
- **Scale with the tree.** The sizes here are for a tree about 880 px wide (the four questions). For wider trees, multiply the band, lockup height, text size and hairline weight by width ÷ 880 (never below 1), so the footer keeps the same share of the image; the side margin stays 48 px to line up with the tree. Fixed sizes made the footer look too small on the two-level trees (Rufus, 2026-11-14).
- **A hairline across the top of the band**, warm grey (`#d8d3c8`), inset by the page margin (48 px) on both sides.
- **One line in the band, vertically centred:**
  - **Left: the publisher's lockup**, logomark plus wordmark, about 30 px tall. For Wisdom and AI this is the Seeds of Renaissance horizontal colour lockup (`life-itself/design` → `sor-design-system/system/logo/lockups/seeds-logo-horizontal-colour-1200.png`). Use the official lockup image; don't set the wordmark in type.
  - **Right: the project and its address**, right-aligned to the margin, in the tree's body font (Bricolage) at 15 px: the project name in bold ink (`#1b1916`), then ` · ` and the URL in muted grey (`#6b655c`). For Wisdom and AI: "**Wisdom and AI** · wisdomandai.org".
- **Name only one publisher.** Wisdom and AI is Seeds of Renaissance research, so no Life Itself credit.
- No date, version or "draft" in the footer; status belongs in the page.

## How it is made today

Post-processing, not the renderer: `life-itself/ai-wise` → `projects/wise-ai-briefing/trees/tools/add_credit.py tree.svg out.svg --png out.png` grows the SVG's height by the band and appends the hairline, the lockup (embedded PNG) and the text, then screenshots the PNG at 2x with headless Chrome.

## Engine ask

A `--credit` option (publisher lockup image, project name, URL) on the `ribbon`, `dendrogram` and `lanes` styles that draws this band, so the footer comes out of the renderer and its overlap check covers it. The older canvas engine has a `footer` frame; the new styles have none.
