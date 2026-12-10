# Design kits (Figma) for Tempo

Reference for mixing these kits with Wonder. Read 2026-12-09 through the Figma MCP (View seat: read only).

## Untitled UI Icons (free 1,100)
File key `78CDAEFbTt3yXCVxQJFPzf`
- Pages: `181:128951` Line icons (free). Duocolor, Duotone, Solid and Master are locked (PRO).
- Line icon categories: General, Arrows, Charts, Layout, Users, Communication, Alerts & feedback, Media & devices,
  Shapes, Development, Files, Security, Finance & eCommerce, Images, Editor, Time, Maps & travel, Weather, Education.
- Kit rules: 24px grid, one stroke weight, keep icons as single paths (no boolean groups), scale the whole icon, never the stroke.
- Use with Tempo: Line set only. Education, Time, Charts and Editor cover study, timer, progress and notes.

## Myna UI (shadcn/ui + Tailwind + Radix)
File key `86Ot17ZnJFRmKt6Se9yY28`. Pages: Components `605:1271`, Design System `0:1`, Assets, Marketing / Application / Email Blocks.

Frames picked:
| Node | Component | Variants |
|---|---|---|
| `2673:1641` | Avatar | text, image; 40px |
| `2674:1721` | Button | default, outline, secondary, destructive, ghost, link × sm 32 / default 36 / lg 40 / icon 40 × default, hover, disabled |
| `2761:2754` | Command palette | 448×276 |
| `2814:1420` | Data table | search input + action, 44px rows, footer "n of m selected" + prev/next |
| `2806:824` | Sonner toast | default, with description, success, info, warning, error; rich colors on/off; stacked; 384px wide |

Tokens (light theme, Tailwind slate + blue):
- Font: Inter. `text-sm` 14/20, `text-base` 16/24; weights 400, 500.
- Colors: primary `#155dfc`, foreground `#020618`, background `#ffffff`, muted `#f1f5f9`, muted-foreground `#62748e`,
  border/input `#e2e8f0`, secondary/accent `#f1f5f9` on `#0f172b`, destructive `#e7000b`.
- Status: emerald `#009966`/`#ecfdf5`/`#a4f4cf`, blue `#155dfc`/`#eff6ff`/`#bedbff`, amber `#e17100`/`#fffbeb`/`#fee685`, red `#e7000b`/`#fef2f2`/`#ffc9c9`.
- Radius: sm 4, md 6, lg/theme 8. Spacing: 4px scale. Shadows: xs `0 1 2 #0000000D`; lg `0 4 6 -2 #0000000D, 0 10 15 -3 #0000001A`.
- Disabled = 50% opacity; hover = 90% opacity of fill.

Fit with Tempo: Tempo already uses `sonner` (package.json), so the Sonner toast frame maps directly.
Tempo has its own themes; take structure, sizes and states from Myna and keep Tempo's theme colors.

Not checked: kit licenses (both are Community files); dark-theme tokens; Design System page.
