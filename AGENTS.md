<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

## Money Plant Project Rules

1. **Strict Module Independence**:
   - The **Expense Tracker** and **Wealth & Portfolio Tracker** must remain completely independent.
   - Never combine household expense totals with net worth or cash balance calculations.
2. **Exact Expense Fields**:
   - Only `date`, `itemName`, optional `category`, `amount`, `paidById`, `type` (`Personal` | `Family / Shared`), and optional `note`.
   - Do **not** add budgets or payment methods.
   - `Personal` / `Family / Shared` is a classification, NOT a privacy restriction — all family members see all family expenses.
3. **Exact Income Fields**:
   - Only `date`, `amount`, `source`, and optional `note`. No destination accounts.
4. **No Google Fonts Downloads**:
   - Do not import `next/font/google`. Keep the local/system font stack in `src/app/globals.css`.
5. **Sample Data Honesty**:
   - Clearly label sample wealth valuations and Price Review entries as demonstration data — never imply they are live market prices.
6. **UI Component Library**:
   - shadcn/ui v4 (`base-nova`) uses `@base-ui/react` primitives (use `render={<Element />}` instead of `asChild`).
7. **Design Palette**:
   - Calm natural green identity (`#1B4332` primary, `#2D6A4F` accent, `#FAF9F6` canvas, `#FFFFFF` cards, `#E7E5DF` borders, `#1E6F49` positive, `#B53D3D` negative).
   - Always apply `tabular-nums` to currency values and numeric table columns.
8. **Data Layer Separation**:
   - Keep mock datasets in `src/data/` and state actions in `src/context/app-state-context.tsx` so Milestone 2 can swap directly to Supabase.
