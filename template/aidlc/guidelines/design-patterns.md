# Design patterns (sample — edit to match your team)

Used by: **aidlc-planner** (Step 3) to shape the plan, **aidlc-developer** (Step 4) to implement it.
When a ticket fits one of these patterns, the plan must say which one and follow it.

## 1. Layered feature flow

```
page.tsx (App Router, src/app/(admin)/…)
  └─ feature components (src/components/<area>/…)      ← presentational + local UI state
       └─ Redux slice thunk (src/store/<domain>Slice.ts) ← server state, loading/error
            └─ fetch("/api/<resource>")                  ← same-origin, cookies sent automatically
                 └─ API route (src/app/api/<resource>/route.ts)  ← validate, forward token
                      └─ service client (src/lib/apiUtils.ts | marketing.ts | billing.ts | simulator.ts)
                           └─ backend service (engine / marketing / billing / simulator)
```

Rules: components never call backend services directly; API routes never hold business logic
that belongs to the engine; each layer is replaceable in tests.

## 2. Redux slice pattern

```ts
interface XState { data: X | null; loading: boolean; loaded: boolean; error: string | null }

export const fetchX = createAsyncThunk("x/fetch", async (id: string, { rejectWithValue }) => {
  const res = await fetch(`/api/x?businessIdeaId=${encodeURIComponent(id)}`);
  if (!res.ok) return rejectWithValue((await res.json()).error ?? "Failed to load");
  return res.json();
});
// extraReducers: pending → loading=true,error=null; fulfilled → data, loaded=true; rejected → error
```

- `loaded` distinguishes "no data" from "never loaded / failed".
- Scope data to the current business idea (see `src/store/ideaScope.ts`).
- Register new slices in `src/store/index.ts`; decide explicitly whether they are persisted.

## 3. Thin proxy API route

See `src/app/api/revenue/route.ts`: params → `serverApiGet/Put` → `NextResponse.json`, with
`errorStatus` + `apiErrorBody` in `catch`. New routes copy this shape.

## 4. Pure core, thin shell

Calculations, formatting, mapping and validation live in pure functions in `src/lib/` and are
unit-tested directly; components and routes only wire them up. (Examples: `financialFormatters.ts`,
`dates.ts`, `planAccess.ts`.)

## 5. Composition over configuration in UI

Build screens from `src/components/ui` primitives (Button, Modal, Input, Table, Tabs, Badge,
Alert…) and `src/components/common` (StageHeader, PageBreadCrumb…). Extend a primitive with a
new variant prop before creating a near-duplicate component.

## 6. Paywall & entitlements

Feature access is checked with `hasFeature()` / `hasActiveSubscription()`; `402` responses are
handled globally by `NotPaidRedirect` — don't add per-page 402 handling.

## 7. Configuration

Server config from env vars, validated at the point of use with a fail-fast error. Constants
(routes, labels, limits) in `src/constant/`.

## Anti-patterns (the planner must flag these)

- Calling a backend service URL from a client component.
- Business rules duplicated in a component and a route.
- New global state for UI-only concerns (use component state or context).
- Copy-pasted component variants instead of a prop.
- Hard-coded colours, fonts or spacing (see `ui-ux-guidelines.md`).
- Swallowed errors / empty `catch {}` on user actions.
