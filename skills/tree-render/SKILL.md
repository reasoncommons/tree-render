---
name: tree-render
description: "Use when turning a nested bullet list or tree of thought (an outline, argument map or mind-map-style tree: a root with its answers, reasons or parts; for example a question tree, issue tree or hypothesis tree) into a static image (SVG and PNG) for a web page, report or post. Covers preparing the text, then rendering a left-to-right branching tree with the bundled CLI and checking the result. Not for flowcharts, org charts or architecture diagrams."
---

# Tree render

Turn a nested bullet list, a tree of thought, into a static image that is good information design and worth sharing. The tree might be a question and its answers (a question, issue or hypothesis tree), an argument and its reasons, or a plan and its parts. The image has the root on the left, coloured branches curving right, each main point with a bold lead. The output is an SVG and a PNG.

Work in two steps, like making a slide: first decide the words, then draw them. The renderer never rewrites text, so every word on the image is a choice you make in step 1.

## 1. Prepare the content

Follow [CONTENT-GUIDE.md](CONTENT-GUIDE.md). The rules that matter most:

- Compress the user's argument; never invent claims, drop qualifiers or change "should" to "does".
- The root is a plain question (about 8 words or fewer). Level 1 holds 3–5 assertions, not topics. Each has 2–4 short leaves. Two levels below the root.
- Each level-1 node opens with a bold lead (6 words or fewer) that stands alone as the point, like a heading. Read alone, top to bottom, the leads tell the argument.
- If the source draws a conclusion, make it the last level-1 node, starting "So".
- Length limits: lead 6 words, the rest of a level-1 node 12, a leaf 14.

Write the tree as Markdown ([render/TREE-FORMAT.md](render/TREE-FORMAT.md)): an H1 title, then nested `-` bullets with two-space indents, the first bullet being the root, and `**lead**` in bold. For example, [examples/speed-of-wisdom.md](../../examples/speed-of-wisdom.md). JSON works too. Tell the user which wording you drafted rather than took from them.

To make a node clickable in the SVG, put a Markdown link in its bullet: `- [How do I draw a good tree?](https://example.org)`, or `- **[Decide the words first,](https://example.org/guide)** then draw them.` The node's whole label becomes the link (the first link if there are several), in every style. Links work when the SVG is inlined in a page or embedded with `<object>`, not with `<img>`; the PNG has none. See [Links](render/TREE-FORMAT.md#links) and [examples/linked-tree.md](../../examples/linked-tree.md).

Before you render, have the content critiqued (step 4).

## 2. Render

One command, with Node 20 or later and nothing to set up (npx fetches the renderer from GitHub the first time, then uses its cache):

```
npx -y github:reasoncommons/tree-render tree.md --out out
```

This writes `out/tree.svg` and `out/tree.png` (at 2x) in the default style, `ribbon`. With `--style NAME` the files are named after the style unless you add `--name NAME`. To try it before you have a tree, `--example` in place of `tree.md` renders the bundled example.

The PNG is drawn by Chrome, Chromium or Edge when one is installed (set `CHROME=/path/to/chrome` if it isn't found). With no browser it is drawn by resvg instead, which npm installs along with the renderer; the result is the same to the eye. `--no-png` writes the SVG only.

Offline, or working in a checkout of the repo: run `npm install` once in this skill's `render/` folder, then run `node bin/render.js tree.md --out out` from there; the options are the same.

Pick a style by purpose:

| Style | Look | Use when |
| --- | --- | --- |
| `ribbon` (default) | Bold root on a dot, tapered ribbons, hairlines to the leaves | Most cases; a host site's own palette (with `--palette`) |
| `coggle-exact` | Coggle's look: thick coloured S-curves, grey root box | Coggle's colourful look; trees more than two levels deep |
| `coggle-thin` | The same layout in IBM Plex Sans, thin branches, outlined root | A quieter page |
| `dendrogram` | Dark S-curves, rounded elbows to the leaves | Print, or a sober look |
| `lanes` | Like `ribbon`, each branch on a soft grey band | Many leaves per branch |

For example:

```
npx -y github:reasoncommons/tree-render tree.md --style ribbon --palette wise-ink --root-style centre --out out
```

The [gallery](../../docs/gallery.md) shows each style and the main options on one tree, with the command for each.

Main options (the full list is in `--help`):

- `--palette wise-ink|wise-print`: the Wisdom and AI site's colours, with a red accent on the "So" branch. Without it each style keeps its own colours.
- `--font arimo|plex|atkinson|bricolage|merriweather|plexmono|quattro`: set the text in another embedded font.
- `--root-style dot|centre|box|outline` (`ribbon`, `dendrogram`, `lanes`): how the root question is drawn.
- `--curve ribbon|coggle|coggle-l1` (`ribbon`, `dendrogram`, `lanes`): the main branches' curve. `ribbon` (default) is the styles' own S; `coggle` is Coggle's S over a run of at least 320 px, longer for a tall tree so the outer branches stay soft S's, not vertical pipes (the tree is a little wider). These styles draw two levels below the root and print a note if a tree has more.
- `--depth N` (`coggle-exact`, `coggle-thin`): show only N levels below the root.
- `--sizes 22,17,15,14` (`coggle-exact`, `coggle-thin`): font sizes in px for the root, level 1, level 2 and deeper. Choose from the leaf size up: fix the leaf (14–16 px on desktop), level 1 at about 1.2x, the root at about 1.6x; leaf 15 gives `--sizes 24,18,15,15`.
- `--root-run` and `--s-run` (`coggle-exact`, `coggle-thin`): how wide the root's branches run; see [coggle-curvature.md](../../docs/design/references/coggle-curvature.md).
- `--animate` (every style): the SVG draws itself in when it loads: branches grow from the root, thickest first, then each line of text fades in, root first. It runs when the SVG is opened, inlined or used as an `<img>`, and stays still for readers who set reduced motion; the PNG is always still. Use it for a hero or a page's lead image, not for a page with several trees. Example: the homepage of [web3.lifeitself.org](https://web3.lifeitself.org).
- `--hover-colour '#2c6a3b'` (with links): linked labels turn this colour on hover, instead of underlining. Use the host site's link or accent colour.
- `--inline` and `--no-font` (every style), for a tree pasted into a page's HTML: `--inline` leaves the fixed width and height off the SVG (the viewBox stays), so it takes its container's width; `--no-font` leaves out the embedded font (about 240 KB smaller), for a page that already loads that font (if it doesn't, the text falls back to Helvetica or Arial and may not fit its lines). The PNG is unchanged by both. A hero tree: `--style dendrogram --font plex --animate --inline --no-font`, then paste the SVG file's contents into the page; no CSS or script is needed.
- To put logos and a share menu (copy link, copy image, share to LinkedIn, Bluesky, X and more) on a tree shown in a page: the [share kit](share/README.md).
- `--no-png`, `--png-engine chrome|resvg`, `--scale N`, `--name N`, `--out DIR`.

A node in JSON may also set `colour` and `textSize` (coggle styles). To convert Markdown to JSON: `npx -y github:reasoncommons/tree-render parse tree.md --out tree.json`. To run a style's overlap check without writing files: `npx -y github:reasoncommons/tree-render check tree.md --style lanes`.

Exit codes: 0 ok; 1 a branch crosses a label or text overlaps (the files are still written); 2 a usage error; 3 nothing to draw the PNG with (no browser and no resvg).

## 3. Look, then fix

Always open the PNG and look at it. Check that:

- nothing overlaps, overflows or is clipped (exit code 1 means it does);
- the bold leads alone, read top to bottom, tell the argument;
- no leaf wraps to three or more lines;
- the branches look roughly balanced.

Fix problems by changing the content: shorten a string, cut a clause, drop a leaf, merge two branches. Never fix them by shrinking the type. Render again; expect two or three rounds.

## 4. Critique (required)

Get a cold read twice: on the drafted content, before the first render, and on the first render. Use one or two independent subagents (a fresh chat if you have none). Give each the material and the checklist below, not your own view of it, and ask for its top problems in order, each with a concrete fix.

- **Content** (give it the source and the tree Markdown): is level 1 MECE, with no overlaps and nothing major missing? Are the nodes assertions, not topics? Do the bold leads alone, top to bottom, tell the argument? Is the root a plain question of about 8 words or fewer, and is every string within the length limits? Do the branches have 2–4 leaves each, roughly balanced? Is any qualifier dropped, claim added or "should" turned into "does"?
- **Visual** (give it the PNG): can every label be read at the size the image will be shown? Does anything overlap, crowd or clip? Does any leaf wrap to three lines? Do the branches look balanced, and does the eye go root, then leads, then leaves?

Apply the points with judgment: take what makes the tree clearer or truer to the source; skip anything that would invent a claim or shrink the type, and tell the user what you skipped and why. Re-render and look again (step 3). If the fixes changed the image a lot, get one more visual critique.

## Not in scope

Deciding the argument itself (that comes from the source), flowcharts, and the interactive view (parked). `--help legacy` lists the older canvas engine (`--format`, `--theme`, `carousel`, `--html`) and JSON styles; don't use them for new images.
