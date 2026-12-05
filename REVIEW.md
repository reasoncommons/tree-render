**Delete this file (and the `review/` folder) before merging.**

# Review: tree render easy install (run 5, branch `easy-install`)

One commit of work on top of `origin/main` (34790f7), plus this file. Nothing is merged; no PR was asked for, so none is open.

## Look at first

1. Run the one command against this branch, in any empty folder (until the branch is merged the command needs `#easy-install`; the README and SKILL.md give the form that works after merge, without it):

   ```bash
   npx -y "github:reasoncommons/tree-render#easy-install" --example --out out
   ```

2. `package.json` at the root (new): the `bin`, the `files` whitelist, and `"private": true` (see defaults).
3. The resvg picture against Chrome's, below: is "the same to the eye" (the words SKILL.md uses) fair?
4. `skills/tree-render/SKILL.md` section 2 and the README's "Try it from code": the wording of the one-command form.

## What changed

- **Root `package.json`**: `bin: tree-render` → `skills/tree-render/render/bin/render.js`, `opentype.js` as a dependency, `@resvg/resvg-js` as an optional dependency, and a `files` whitelist (`skills/tree-render/` without `render/test/` and `render/out/`, plus `examples/speed-of-wisdom.md`). The package is 1.4 MB packed, 103 files; the docs and archive (about 46 MB) are not installed. Root `npm test` runs the renderer's tests.
- **`--example`**: renders the bundled `examples/speed-of-wisdom.md`, so the first try really is one command with no file to fetch.
- **Browser discovery** (`scripts/png.js`): `$CHROME`, then Chrome, Chromium, Chrome Canary or Edge in `/Applications` and `~/Applications` (macOS); `google-chrome`, `google-chrome-stable`, `chromium`, `chromium-browser` or `microsoft-edge` on `PATH` and in `/usr/bin`, `/usr/local/bin`, `/snap/bin`, `/opt/google/chrome` (Linux); Chrome, Chromium or Edge under Program Files, Program Files (x86) and Local AppData, and on `Path` (Windows); then Playwright's cache as before (now also its Windows location).
- **PNG without a browser** (`scripts/png-resvg.js`, new): when no browser is found and `@resvg/resvg-js` is installed, the PNG is drawn by resvg and a one-line note goes to stderr. `--png-engine chrome|resvg` (or `TREE_RENDER_PNG`) forces one. Exit code 3 now means neither is available.
- **`check`**: `tree-render check tree.md [--style NAME] [style options]` runs that style's own overlap check, prints its usual result line and exit code, and writes no files. With a canvas flag (`--format` and so on) it is still the old canvas engine's check, now listed that way under `--help legacy`.
- **Docs**: SKILL.md and the README (gallery command, the paste-in prompt's step 2, the agent section and "Try it from code") use `npx -y github:reasoncommons/tree-render …`. SKILL.md keeps one line for offline use or a checkout (`npm install` in `render/`, then `node bin/render.js`).
- **Tests**: 422 pass (412 before). New: discovery on each platform (with a fake file system), engine choice, WOFF unpacking, font renaming, a resvg PNG of the right size with its text drawn, `check` per style, `--example`, `--png-engine`, and the root `package.json` staying in step with the renderer's. The docs test now also runs every `npx -y github:reasoncommons/tree-render …` command in the README and SKILL.md.
- A changelog entry: `changelog/2026-12-05-one-command-install.md` (`promote: false`).

## Evidence

Install from GitHub, fresh npm cache, empty folder, on the Mac (17 s the first time, about 5 s afterwards):

```
$ npx -y "github:reasoncommons/tree-render#easy-install" --example --out out
speed-of-wisdom.svg, speed-of-wisdom.png  style ribbon · 1204×865 · ok
$ npx -y "github:reasoncommons/tree-render#easy-install" tree.md --style coggle-exact --out out
coggle-exact.svg, coggle-exact.png  style coggle-exact · 646×285 · 5 nodes
$ CHROME=/nonexistent npx -y "github:reasoncommons/tree-render#easy-install" check tree.md --style lanes
check  style lanes · 907×626 · ok
$ CHROME=/nonexistent npx -y "github:reasoncommons/tree-render#easy-install" tree.md --out out-resvg
tree-render: no Chrome, Chromium or Edge found, so the PNG is drawn by resvg (text can sit a fraction of a pixel differently; set CHROME=/path/to/chrome for the reference rendering)
tree.svg, tree.png  style ribbon · 851×522 · ok
```

The PNG that first command wrote:

![The example tree as rendered by npx from the GitHub branch](review/npx-from-github-example.png)

Chrome (left) and resvg (right), the example in `ribbon`:

![Chrome and resvg renders of the ribbon example side by side](review/chrome-vs-resvg-ribbon.png)

Detail in Bricolage Grotesque, Chrome above and resvg below (the bold leads were the hard part: see "Did not come for free"):

![Detail of Chrome and resvg renders in Bricolage](review/chrome-vs-resvg-bricolage-detail.png)

Tests (`cd skills/tree-render/render && npm install && npm test`, and `npm test` at the root):

```
ℹ tests 422
ℹ pass 422
ℹ fail 0
ℹ skipped 0
```

## Not verified

- **Linux and Windows were not run.** Discovery there is tested only against a fake file system; the candidate paths are the standard ones. No Docker on this machine. The Beads task "Check the renderer runs on the remote machine" (`tree-render-bjp.3`) would cover Linux: run the command in "Look at first" on headless.
- **resvg on Linux and Windows**: `@resvg/resvg-js` ships prebuilt binaries for them; only the macOS arm64 one was exercised.
- The README's paste-in prompt with the new step 2 was not tried in a fresh chat (`tree_render-bto.7`).

## Did not come for free

- resvg ignores `@font-face` and picks fonts by the names inside the font files, and several bundled fonts name themselves differently from their CSS rule (the SemiBold of Bricolage calls itself the Regular of "Bricolage Grotesque SemiBold"; iA Writer Quattro's bold says weight 400). First renders had no bold leads. The fix: each embedded font is unpacked (WOFF 1.0 inflated) and given a fresh name table and weight matching its rule before it is handed to resvg. Checked by eye in Plex, Bricolage, Quattro, Plex Mono, Merriweather and Atkinson, and in `ribbon`, `coggle-exact`, `dendrogram`, `lanes` and `coggle-thin`.
- Differences that remain between the engines: glyph edges and positions by a fraction of a pixel (1–10% of inked pixels differ strongly at 2x, nothing visible at reading size). In the legacy canvas engine the root title is slightly lighter under resvg (Chrome thickens Apfel Grotezk Mittel there; resvg does not). The five current styles are not affected.

## Defaults taken (alternatives)

- **Chrome stays the default PNG engine when found; resvg only as the fallback.** Chrome is the reference the golden images were made with. Alternative: resvg always, which makes output identical on every machine and drops the browser entirely; worth doing after a closer look at text differences.
- **resvg is an optional dependency, installed by default** (about 7 MB more in the npx cache). Alternative: leave it out and ask people to install it; that makes "no Chrome" a two-step path.
- **`--example` flag and the example shipped in the package**, to make the trial a true one-liner. Alternative: tell people to download the example file first.
- **`"private": true`** in the root `package.json`, so nobody publishes to npm by accident (the brief: GitHub only). Installing from GitHub is not affected. Remove it when you decide to publish.
- **Version 0.1.0**, matching `render/package.json`. `"license": "MIT"` is copied from there too, but the repo has no LICENSE file: worth adding one.
- **Edge counts as a browser** (it is Chromium and takes the same flags), mainly so Windows works out of the box. Not run on Windows.
- **`check` keeps its old meaning when a canvas flag is given**, rather than removing the legacy check.
- **Both `package.json` files stay** (root for installing, `render/` for the skill-only copy and development); a test keeps their dependencies equal.
- **`docs/gallery.md` still shows `node bin/render.js …`** (it is outside this run's files). The commands work in a checkout; switching them to the npx form is a find-and-replace.
- `npx` asks GitHub for the latest commit on every run (the 5 s). Alternative later: publish to npm, or pin a tag in the docs.

## Beads tasks this covers (state not changed)

- `tree_render-bto.1` Run tree-render with npx from GitHub (root package.json): done.
- `tree_render-bto.3` Find Chrome on Linux and Windows for the PNG: done in code, not run on those systems.
- `tree_render-bto.4` PNG without a browser (resvg): done.
- Docs plan items 3 (`check`) and 5 (skill without `npm install`): done. Item 2 (`--help`) was already done on main. Item 7 (smoke test of doc commands) existed; extended to the npx form.
- Not touched: `tree_render-bto.6` (hosted renderer), `tree_render-bto.7` (prompt test), `tree-render-bjp.3` (remote machine check).

## Open questions

1. Merge as is, then run the command once on headless (Linux) and once on a Windows machine?
2. Should resvg become the only PNG engine, so every machine gives the same picture?
3. Add a LICENSE file (MIT is claimed in `package.json`)?
