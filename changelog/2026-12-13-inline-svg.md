---
date: 2026-12-13
title: Tree render writes an SVG ready to paste into a page
promote: false
---

Two new options for a tree shown inline on a web page: `--inline` leaves the fixed width and height off the SVG, so it takes the width of whatever holds it, and `--no-font` leaves out the embedded font when the page already loads it, which cuts the file from about 250 KB to about 10 KB. With `--animate`, one command gives a tree that draws itself in, as on [web3.lifeitself.org](https://web3.lifeitself.org), with no CSS or script to copy.
