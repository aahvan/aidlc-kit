# Coding standards (sample — edit to match your team)

Used by: **aidlc-planner** (Step 3), **aidlc-developer** (Step 4). The repo's `CLAUDE.md` is the
source of truth for architecture; this file is the checklist the agents apply to every change.

## Language & tooling

- TypeScript in `src/`; tests are `.js` (ES modules) in `tests/`. `noImplicitAny` is off — don't add
  annotations just to satisfy it, but do type public function signatures and slice state.
- Imports from `src/` use the `@/` alias (`@/lib/apiUtils`), except in files that tests import
  directly with `--experimental-strip-types` — those use relative `./x.ts` imports (see
  `src/lib/apiUtils.ts`).
- Must pass before a phase is approved: `npm run lint`, `npm run typecheck`, `npm run test:unit`.
- Prettier config in `prettier.config.js`; match the surrounding file's quote style.

## Naming

| Thing | Convention | Example |
|-------|-----------|---------|
| React component | `PascalCase.tsx`, default export | `StageHeader.tsx` |
| Component folder | `src/components/<area>/` | `src/components/financial-table/` |
| Hook | `useX.ts` in `src/hooks/` | `useModal.ts` |
| Redux slice | `<domain>Slice.ts` in `src/store/` | `revenueSlice.ts` |
| Pure helpers | camelCase module in `src/lib/` | `currencyUtils.ts` |
| API route | `src/app/api/<resource>/route.ts` | `src/app/api/revenue/route.ts` |
| Constants | `UPPER_SNAKE` exported from `src/constant/` | `ROUTES` |
| Test file | `tests/<feature>.test.js` | `tests/subscription.test.js` |

## Functions & modules

- Small, single-purpose functions. Put logic that can be unit-tested (formatting, calculations,
  validation, mapping API shapes) in `src/lib/*.ts` as pure functions, not inside components.
- No dead code, commented-out blocks, or `console.log` left behind (`console.error` in route
  catch blocks is fine).
- Comments explain *why* (a constraint, a bug it prevents, a ticket id) — not what the code says.
- Don't swallow errors: catch, map to a user-facing state or HTTP status, and keep the cause.

## API routes (`src/app/api/**/route.ts`)

- Thin proxy: validate params → call the service through `src/lib` (`serverApiGet/Put/Post`,
  `marketing.ts`, `billing.ts`, `simulator.ts`) → return JSON.
- Missing/invalid input → `400` with `{ error }`. Errors → `errorStatus(error)` and
  `apiErrorBody(error, { error: "<route message>" })` so engine status codes (402, 404, 409…)
  pass through.
- `encodeURIComponent` every value placed in a URL path.
- Service base URLs come from env with fail-fast (`503`) — never a localhost fallback.
- Acting for the user themselves (billing, account) → `getAuthenticatedUser()`; never trust a
  user/customer/subscription id sent from the browser.

## Security

- No secrets in client code; only `NEXT_PUBLIC_*` vars reach the browser.
- Tokens come from the session cookie via `extractAccessTokenFromRequest()`; don't read or log them.
- Escape/sanitise any user or AI-generated HTML (see `src/lib/markdown.ts`).
- Entitlement checks use `hasActiveSubscription` / `hasFeature` from `src/lib/subscription.ts`.

## Dependencies

- No new npm package without it being called out in the approved plan (name, size, licence,
  why the existing stack can't do it).
