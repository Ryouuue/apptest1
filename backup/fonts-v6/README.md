# Font backup (v6, before the v7 font rework)

Temporary. Delete this folder once you are happy with the new fonts.

## Try the old fonts without restoring anything
Settings > Look and feel > Fonts > **Classic**. That brings back every theme's v6 fonts instantly.

## Restore the v6 font files for good
1. Delete `css/fonts.css` (or empty it).
2. Copy `js/themes.js` from this folder over `js/themes.js` (only the theme font-wait names changed).
3. Optional: remove the `<link rel="stylesheet" href="css/fonts.css">` line from `index.html`
   and the `assets/type/*.ttf` line from `package.json` > build > files.

The theme sheets in `css/` here are untouched copies; the v7 rework did not edit them
(all new fonts live in `css/fonts.css`), so they are only a safety net.
