# Tree render

Tree render turns a nested bullet list into a clear, beautiful and easy to understand diagram you can put on a web page or share.

It is for "trees of thought": a question with sub-questions, a thesis and its reasons, a plan and its parts.

![Before and after. Left: wordy notes as a nested bullet list, starting "How fast should we be developing AI? Given the existential risk…". Right: the same argument drawn by tree-render: the question "How fast should we develop AI?" on a dot, with five tapered branches curving right to five short points, each opening with a bold lead; the last, the conclusion, in red.](docs/images/hero-before-after.png)

Question trees, issue trees, hypothesis trees, argument maps and mind-map-style outlines are all trees of thought, and all render the same way.

**Try it in your browser: [reasoncommons.com/tree-render](https://reasoncommons.com/tree-render).** Paste a list, see the tree, download the picture. Nothing to install.

## Gallery

![The same tree in five styles: ribbon (the default), coggle-exact, coggle-thin, dendrogram and lanes.](docs/images/styles-strip.png)

Five styles: `ribbon` is the default; pick another with `--style`:

```bash
npx -y github:reasoncommons/tree-render --example --style coggle-exact --out out
```

Some useful variants: ribbon in a site's own palette and font, ribbon with Coggle's curves, Coggle's look in a print palette, and a one-level tree.

| Ink and seal | Coggle's curves | Coggle, print palette | One level |
| --- | --- | --- | --- |
| [<img src="docs/images/gallery/ribbon-wise-ink.png" width="220" alt="Ribbon in wise-ink with Bricolage">](docs/gallery.md#ink-and-seal-the-wisdom-and-ai-site) | [<img src="docs/images/gallery/ribbon-curve-coggle.png" width="220" alt="Ribbon with Coggle's curves">](docs/gallery.md#coggles-curves) | [<img src="docs/images/gallery/coggle-exact-wise-print.png" width="220" alt="coggle-exact in wise-print with Bricolage">](docs/gallery.md#print-palette-with-bricolage) | [<img src="docs/images/gallery/ribbon-one-level.png" width="220" alt="A one-level ribbon tree">](docs/gallery.md#a-one-level-tree) |
| `--palette wise-ink --font bricolage` | `--curve coggle` | `--style coggle-exact --palette wise-print --font bricolage` | `--root-style centre` |

The [gallery](docs/gallery.md) shows every style and the main options on the same tree, each with the command that made it. `ribbon`, `dendrogram` and `lanes` draw their main branches with their own curve by default; `--curve coggle` gives Coggle's curve instead, over a run long enough to keep its soft corners (a little wider). They draw two levels below the root; for deeper trees use `coggle-exact`.

## Write your own tree

A tree is a Markdown file: an H1 title, then nested bullets indented two spaces. The first bullet is the root: usually a question, or a claim or goal. Put the opening words of each main point in bold: that is the lead, and read alone the leads should tell the argument.

```markdown
# Go at the speed of wisdom

- How fast should we develop AI?
  - **The risks are real** and contested, and the uncertainty itself calls for caution.
    - The precursors became visible in 2026.
    - Experts disagree deeply on the odds, and we must decide anyway.
  - **So push towards the speed of wisdom:** every actor, with its own lever.
    - Labs: accept binding external checks.
    - States: build verification, agree red lines.
```

The full example is [examples/speed-of-wisdom.md](examples/speed-of-wisdom.md). Good trees are short: 3–5 main points, 2–4 short points under each, two levels below the root. The [content guide](skills/tree-render/CONTENT-GUIDE.md) says how to get there from a long argument.

## Options

The most useful: `--style NAME`, `--palette wise-ink|wise-print` (other colours, with a red "So…" branch), `--font NAME`, `--depth N`, `--no-png`, `--out DIR`. See [SKILL.md](skills/tree-render/SKILL.md) for what each style is for and the main options, [TREE-FORMAT.md](skills/tree-render/render/TREE-FORMAT.md) for the input format (Markdown or JSON), and `npx -y github:reasoncommons/tree-render --help` for everything.

For a tree on a web page, `--animate` makes the SVG draw itself in when it loads, and `--inline --no-font` writes it ready to paste into the page's HTML (no fixed size; the page supplies the font, IBM Plex Sans here):

```sh
npx -y github:reasoncommons/tree-render tree.md --style dendrogram --font plex --animate --inline --no-font
```

## No install: paste a prompt

Copy this into any AI chat (Claude, ChatGPT and others), then paste your tree, outline or notes at the end. It prepares the content and, if the AI can run code, renders the image.

```text
Turn my material (at the end) into a tree diagram using tree-render: https://github.com/reasoncommons/tree-render

1. CONTENT (always). Make a tree from my material, following https://github.com/reasoncommons/tree-render/blob/main/skills/tree-render/CONTENT-GUIDE.md. Compress my argument: never invent claims, drop qualifiers or change "should" to "does".
- Root: a plain question, 8 words or fewer. Under it, 3-5 main points (assertions, not topics), each with 2-4 short points (14 words or fewer). Two levels below the root.
- Each main point opens with a bold lead (6 words or fewer) that stands alone as the point, like a heading; the rest (12 words or fewer) qualifies it. Read alone, top to bottom, the leads tell the argument.
- If my material reaches a conclusion, make it the last main point, starting "So".
Output the tree as Markdown: an H1 title, then nested "- " bullets indented two spaces, the first bullet being the root, and **lead** in bold. Then list any wording you drafted rather than took from me.

2. RENDER, if you can run commands (needs Node 20 or later). Save the tree as tree.md, then:
  npx -y github:reasoncommons/tree-render tree.md --out out
This writes out/tree.png and out/tree.svg. Exit code 1 means a branch crosses a label: shorten the text and render again, never shrink the type. Look at the image before showing it to me.

3. NO COMMANDS? Then give me the tree from step 1 in a code block and tell me to paste it into https://reasoncommons.com/tree-render/app.html, which draws the same image in the browser and lets me download it.

My material:
```

## Use it from an AI agent

Install the skill with the [skills](https://www.npmjs.com/package/skills) CLI. It works with Claude Code, Codex, Cursor and other agents that read skills:

```bash
npx skills add reasoncommons/tree-render
```

It asks which agents to install for, and whether for this project or for all your projects (add `-g` for all). Then ask your agent to "draw this as a tree" and give it your notes or bullet list. The skill tells it how to tighten the text, render the image and check the result. The agent runs the renderer with `npx`, so you need Node 20 or later and nothing else.

## Try it from code

One command, with Node 20 or later:

```bash
npx -y github:reasoncommons/tree-render --example --out out
```

That fetches the renderer from GitHub and writes `out/speed-of-wisdom.png` and `out/speed-of-wisdom.svg` from the bundled [example](examples/speed-of-wisdom.md). For your own tree, give the file in place of `--example`:

```bash
npx -y github:reasoncommons/tree-render tree.md --out out
```

The PNG is drawn by Chrome, Chromium or Edge when one is installed, and otherwise by [resvg](https://github.com/yisibl/resvg-js), which needs no browser. To have a `tree-render` command, `npm install -g github:reasoncommons/tree-render`. It is not on the npm registry.

![The full tree drawn by tree-render: "How fast should we develop AI?" on the left, five tapered ribbons curving right to five bold-led answers (the last, the conclusion, in red), each with three or four short points on hairlines.](docs/images/hero-ribbon.png)

## In the browser

[reasoncommons.com/tree-render](https://reasoncommons.com/tree-render) does what the command does, on a web page: paste or type a tree, or drop a file on it (Markdown, JSON, or a Coggle `.mm` or text export), see it drawn as you type in any of the five styles, and download the SVG or a 2x PNG. The SVG is the same, byte for byte, as the command's. Everything happens in your browser; nothing is uploaded. **Copy link** puts the tree in the link itself, so anyone with the link can read the tree.

The page is one file with the fonts inside, so it also works offline. To build it from a checkout:

```bash
cd skills/tree-render/render && npm install && npm run build:web
```

Then open `skills/tree-render/render/out/web/index.html`. The hosted copy is that file, committed as `website/tree-render/app.html` in [reasoncommons/reasoncommons](https://github.com/reasoncommons/reasoncommons); to update it, build, copy the file there and push.

## Working on tree-render

Contributors and agents working on the renderer itself: start with [AGENTS.md](AGENTS.md). The design history is in [docs/design/](docs/design/), and work is tracked in Beads (`bd ready`).


