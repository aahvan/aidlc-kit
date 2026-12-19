# Coding standards (sample — edit to match your team)

Used by: **aidlc-planner** (Step 3), **aidlc-developer** (Step 4). The repo's `CLAUDE.md` (or
README / architecture docs) is the source of truth for architecture; this file is the checklist
the agents apply to every change.

## Language & tooling

- Use the project's language settings and compiler / linter configuration. Don't weaken them
  (no new `any`, `@ts-ignore`, `eslint-disable`) to make a change pass.
- Type public function signatures, API request/response shapes and shared state.
- Use the project's import style and path aliases (e.g. `@/`). Follow the file you're editing.
- Must pass before a phase is approved: the lint, typecheck and test commands in
  `aidlc/config.yml` → `workflow.commands`.
- Formatting comes from the project's formatter config. Match the surrounding file.

## Naming

| Thing | Convention | Example |
|-------|-----------|---------|
| UI component | `PascalCase` file and export | `UserCard.tsx` |
| Component folder | grouped by feature/area | `components/<area>/` |
| Hook | `useX` | `useDisclosure.ts` |
| State module (store, slice, context) | named after its domain | `<domain>Store.ts` |
| Pure helpers | camelCase module, one concern per file | `currency.ts` |
| API route / controller | named after the resource | `api/<resource>/route.ts` |
| Constants | `UPPER_SNAKE`, exported from one constants module | `ROUTES` |
| Test file | mirrors the unit or feature under test | `<feature>.test.ts` |

Replace the examples with the project's real conventions and folders.

## Functions & modules

- Small, single-purpose functions. Put logic that can be unit-tested (formatting, calculations,
  validation, mapping API shapes) in pure modules, not inside components or route handlers.
- No dead code, commented-out blocks or debug logging left behind. Error logging in route catch
  blocks is fine.
- Comments explain *why* (a constraint, a bug it prevents, a ticket id), not what the code says.
- Don't swallow errors: catch, map to a user-facing state or HTTP status, and keep the cause.

## API routes / controllers

- Thin layer: validate input → call a service → return a response (see `design-patterns.md` §1).
- Missing/invalid input → `400` with a consistent error body (e.g. `{ error }`). Downstream errors
  keep their status code (401, 403, 404, 409…) through the project's shared error helper.
- Encode every value placed in a URL path.
- Service base URLs and secrets come from env, validated with a fail-fast error. Never fall back
  to localhost.
- Actions on the user's own data take the user's identity from the server-side session. Never trust
  a user, customer or account id sent from the browser.

## Security

- No secrets in client code. Only explicitly public env vars reach the browser.
- Auth tokens are read on the server through the project's auth helper. Don't log them or send
  them to the client.
- Escape or sanitise any user-supplied or AI-generated HTML before rendering it.
- Authorisation and entitlement checks use the project's shared helpers, on the server, not
  ad-hoc checks in components.

## Dependencies

- No new package without it being called out in the approved plan (name, size, licence,
  why the existing stack can't do it).
