# Testing standards (sample — edit to match your team)

Used by: **aidlc-planner** (test plan), **aidlc-tester** (Step 5).

## Runner & layout

- Node's built-in runner: `npm run test:unit`
  (`node --experimental-strip-types --no-warnings --test "tests/**/*.test.js"`).
- One file per feature: `tests/<feature>.test.js`. Start with a header comment saying what it
  covers and `// Run: npm run test:unit`.
- `import { test, describe } from "node:test"; import assert from "node:assert/strict";`
- `.js` test files use ES-module `import`, so the project's `package.json` needs `"type": "module"`
  (or a `tests/package.json` containing `{ "type": "module" }`). If the project already names its
  tests differently (`.mjs`, `.spec.ts`), follow the existing convention.
- Import pure modules straight from `src/**/*.ts` (types are stripped at run time). Those modules
  must use relative `./x.ts` imports, not `@/`.

## What to test, and how

| Kind of code | How to test |
|--------------|-------------|
| Pure logic in `src/lib`, slices' reducers, formatters, validators | Import and call; assert outputs, including edge cases |
| API route behaviour | Extract the decision logic into a pure function and test it; for wiring, source assertions (below) |
| Components / markup / a11y attributes | Source assertions: read the file and `assert.match` the required markup (`aria-label`, token classes, no hex) |
| Config, Docker, nginx | Source assertions on the files |

Source assertions are a good fit for wiring and markup checks. Keep the
regex specific enough that it fails if the behaviour is removed.

## Acceptance-criteria traceability

- Every test name starts with the AC (or FR/NFR) it proves: `test("AC-3: export is disabled with no rows", …)`.
- Each AC has ≥ 1 test; a negative/edge case where the AC implies one.
- ACs that can't be unit-tested (visual fidelity, real network) are listed in the test report as
  **NOT TESTABLE (unit)** with manual verification steps.

## Rules

- No network, no real credentials, no timers/sleeps; fake `fetch` when needed.
- Deterministic: fixed dates (`new Date("2026-01-01T00:00:00Z")`), no reliance on test order.
- Fixtures in `tests/fixtures/`.
- Never `test.skip` / `test.todo` to hide a failure; never loosen an assertion to make it pass.
- A test that fails because the code is wrong is a **defect** for Step 4, not a test to edit.
