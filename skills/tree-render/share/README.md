# Share kit: logos and a share menu for a tree on a page

For a tree shown inline on a web page (a hero, a lead image). It adds, in the tree's bottom-left corner:

- your logos, all the same height, starting at the left edge of the root label and sitting on the baseline of the tree's last line (measured from the SVG, so it holds for any tree, style and size);
- a bare share icon that opens a menu: **Copy link**, **Copy image**, **Download image** (and the phone's own share sheet where it can take files), then **Share to** LinkedIn, Bluesky, X, Facebook, WhatsApp, and Email.

Live example: the claims map on [web3.lifeitself.org](https://web3.lifeitself.org) (built the same way, with positions computed at build time). Local example: [example/index.html](example/index.html).

## Use

1. Render the tree with a PNG next to the SVG (the image people copy and share), ideally animated: `node render/bin/render.js tree.md --style dendrogram --animate --hover-colour '#2c6a3b' --out out`.
2. Make the markup:

   ```sh
   node share/snippet.mjs --svg out/tree.svg --img /img/tree.png --url https://example.org/page \
     --title "Share title" --text "One sentence for the post" --name tree.png \
     --logo "/img/our-logo.png|Our name|https://example.org" --logo "/img/partner.png|Partner|https://partner.org"
   ```

3. Put the output in the page, and load the kit once per page: `<link rel="stylesheet" href="tree-share.css">` and `<script defer src="tree-share.js"></script>`. The markup has no blank lines, so it also works as raw HTML in Markdown pages.

## Notes

- **Without the script** (for example Markdown pages that drop `<script>`; on Flowershow load it through the `head` key in `config.json`): the share links still work, the copy and download items are hidden, and the logos sit under the tree.
- **Copy image** fetches the PNG, so it must be same-origin or served with CORS (`Access-Control-Allow-Origin`). Firefox and older Safari fall back to downloading it.
- **Theme** with the variables on `.tr-figure`: `--tr-ink`, `--tr-muted`, `--tr-menu-bg`, `--tr-hover-bg`, `--tr-accent`, `--tr-logo-h` (default 32px: don't go below a logo's own minimum).
- The menu opens upwards, so leave room above the bottom-left corner (the root label's column is usually empty there).
- Brand icons: [Simple Icons](https://simpleicons.org) (CC0).
