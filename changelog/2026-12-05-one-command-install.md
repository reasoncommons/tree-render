---
date: 2026-12-05
title: Tree render now runs with one command, and no longer needs Chrome
promote: false
---

You can now turn a nested bullet list into a tree image with one command and nothing to set up beyond Node: `npx -y github:reasoncommons/tree-render tree.md --out out` (or `--example` in place of `tree.md` to try the bundled example). The PNG no longer needs Chrome: where no browser is installed it is drawn without one, and Chrome, Chromium and Edge are now found on macOS, Linux and Windows. See the [README](https://github.com/reasoncommons/tree-render#try-it-from-code).
