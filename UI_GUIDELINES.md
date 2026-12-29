# Money Plant — UI Guidelines

## Design Personality
Premium, minimal, calm, modern, and financially trustworthy.

## Color Tokens

| Token | Hex | Usage |
| --- | --- | --- |
| Primary (Deep Forest) | `#1B4332` | Primary CTAs, active nav indicator, main chart series |
| Accent (Soft Emerald) | `#2D6A4F` | Secondary highlights, eyebrow labels |
| Featured Lime Accent | `#C8F16B` (border `#B5DF56`, text `#111611`) | `FeaturedMetricCard` for focal KPIs only (Total Income, Net Worth, Monthly Family Spend, Report Period Total) |
| Canvas Background | `#FAF9F6` | Page background |
| Surface | `#FFFFFF` | Cards, tables, dialogs |
| Border | `#E7E5DF` | Hairline dividers |
| Text Primary | `#181A18` | Headings, values |
| Text Muted | `#737A74` | Captions, axis labels |
| Positive Value | `#1E6F49` (bg `#ECF6F0`) | Gains, favourable MoM deltas |
| Negative Value | `#B53D3D` (bg `#FBEDED`) | Losses, sell/destructive actions |

## Typography & Layout
- Local/system font stack (no Google Font downloads).
- Always apply `.tabular-nums` to currency values, quantities, and percentages.
- Collapsible desktop sidebar (`238px`/`68px`), mobile bottom navigation (`360px`/`390px`) with central `+ Add Expense` button and `More` sheet.
- Use `FeaturedMetricCard` sparingly — at most one per financial section/module.
