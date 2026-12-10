# Shop page before the v6 storefront rework

Snapshot of the shop as it was before the storefront layout (featured spotlight, product row, category tiles, wallet panel and Capri) replaced it.

- `js/shop.js`: the old `js/shop.js`, unchanged.
- `css/shop-app-block.css`: the shop rules from `css/app.css` (the "shop" block, from `.shp{...}` through `.shp-trybar>span`, about lines 1237-1412 at the time). These rules were never removed from `css/app.css`; the copy is only for comparison.

## Restore the old shop

1. Copy `backup/shop-v6/js/shop.js` over `js/shop.js`.
2. Empty `css/shop.css` (keep the file, `index.html` still links it).
3. Optional: delete `assets/capri/shop/` (only the new shop uses `capri-pose.webp`).

Nothing else changed: `css/app.css`, the theme stylesheets and every global the other scripts use (`SHOP_ITEMS`, `owns`, `shopPrice`, `shopItem`, `worn`, `equip`, `avaHTML`, `ACT.shopOpen`, `ACT.shopPreview`, `ACT.shopUse`, ...) keep the same names and behaviour.
