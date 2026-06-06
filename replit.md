# NexusCommerce — Smart E-Commerce Platform

A production-ready full-stack e-commerce web application with an AI recommendation system and fake review detection engine. Built as a portfolio/internship-grade project.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/web run dev` — run the frontend (port 22333)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 19 + Vite + Tailwind CSS + shadcn/ui + Framer Motion
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Charts: Recharts

## Where things live

- `lib/api-spec/openapi.yaml` — single source of truth for all API contracts
- `lib/db/src/schema/` — Drizzle table definitions (products, users, orders, reviews, cart)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/lib/fakeReviewDetector.ts` — AI fake review detection engine
- `artifacts/api-server/src/lib/recommendationEngine.ts` — AI recommendation engine
- `artifacts/web/src/pages/` — Frontend pages (home, products, product-detail, cart, checkout, orders, admin)
- `artifacts/web/src/index.css` — Theme tokens and CSS variables

## Architecture decisions

- **Session-based cart/orders** — No auth required; sessionId stored in localStorage and passed via request body for cart/order operations.
- **AI fake review detection** — Pure heuristic ML model with 8 signals (comment length, spam keywords, exclamation density, all-caps ratio, author name patterns, rating-comment mismatch, repetition, product specificity). Diminishing-returns scoring to prevent false positive stacking.
- **AI recommendations** — Hybrid collaborative filtering + content-based: uses order co-occurrence when data exists, falls back to category affinity + tag overlap, then popularity.
- **Contract-first API** — OpenAPI spec gates all development; Orval generates typed React Query hooks and Zod validation schemas from the same spec.
- **Numeric fields** — All monetary/rating values stored as `numeric` in Postgres and parsed to `Number()` on serialization to avoid floating-point drift.

## Product

- Browse 21 products across 6 categories (Electronics, Clothing, Books, Home & Garden, Sports, Beauty)
- Real-time fake review detection with trust badges (Verified / Suspicious / Fake Detected)
- AI-powered personalized recommendations (purchase history → category affinity → popularity fallback)
- Similar products panel on each product page
- Full cart management (add, update quantity, remove, clear)
- Checkout flow with shipping address and payment method
- Order history with status tracking
- Admin dashboard with revenue charts, platform stats, and fake review metrics

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `SelectItem` components must have a non-empty `value` prop — use `"all"` for "All Categories" filters, never `""`
- Products page category state must default to `"all"` (not `""`) to match the SelectItem
- Monetary fields come out of Drizzle as strings — always wrap in `Number()` before returning from routes
- `numeric` columns in Postgres return as strings in node-postgres; Drizzle doesn't auto-coerce them

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
