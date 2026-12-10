# ConstructQA Web (`@constructqa/web`)

Frontend workspace for **ConstructQA**, an experimental AI-assisted quality assurance platform for construction issue reports.

## Stack

- React 19 + TypeScript (strict mode) + Vite
- Custom CSS with centralized design tokens (no CSS framework)
- Locally bundled typography: `@fontsource-variable/instrument-sans` and `@fontsource/ibm-plex-mono`
- Icons: `lucide-react`

## Visual Direction — Technical Editorial

- **Brand**: `ConstructQA` (no trailing period) with **The Reference Point** logo mark
- **Palette**: Warm paper (`#F2F0E9`), working surface (`#FAF9F5`), carbon ink (`#242923`), secondary ink (`#666B61`), accent (`#C24D28`), positive (`#536B59`), warning (`#986017`), error (`#A32E2E`), structural gridlines (`#B9BCB2`)
- **Geometry**: Square corners, crisp `1px` hairlines, deliberate whitespace, no decorative shadows or gradients

## Structure

- `public/favicon.svg` — The Reference Point SVG symbol
- `src/styles/tokens.css` — Centralized color, typography, spacing, layout, and focus tokens
- `src/styles/typography.css` — Bundled Fontsource imports and typographic scale
- `src/styles/global.css` — Base resets, accessible focus styles, skip link, reduced-motion rules
- `src/components/layout/` — `Brand.tsx`, `SystemStatus.tsx`, `AppHeader.tsx`
- `src/api/health.ts` — Abortable `/api/health` client

## Development Commands

Run from the repository root:

```bash
# Start API (127.0.0.1:3000) and Web (localhost:5173) together
npm run dev

# Start Web workspace alone (useful to test API unavailable state)
npm run dev -w @constructqa/web

# Type-check and build production bundle
npm run build -w @constructqa/web

# Preview built bundle locally
npm run preview -w @constructqa/web
```

In development, Vite proxies `/api/*` requests to `http://127.0.0.1:3000` (configured in `vite.config.ts`).
