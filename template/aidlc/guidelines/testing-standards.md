# Testing standards (sample — edit to match your team)

Used by: **aidlc-planner** (test plan), **aidlc-tester** (Step 5).

## Runner & layout

- Use the project's existing test runner (Vitest, Jest, `node:test`, Playwright…) and the test
  command in `aidlc/config.yml` → `workflow.commands`. Don't add a second runner.
- Follow the project's existing file naming and location (`*.test.ts`, `*.spec.ts`, `__tests__/`,
  `tests/`). If there are no tests yet, use one file per feature: `tests/<feature>.test.ts`.
- Start each new file with a header comment saying what it covers and how to run just that file.

## What to test, and how

| Kind of code | How to test |
|--------------|-------------|
| Pure logic: formatters, validators, mappers, calculations, reducers / state transitions | Import and call; assert outputs, including edge cases |
| API route / controller behaviour | Extract the decision logic into a pure function and test it; test the wiring with the runner's request helpers or a mocked service |
| Components / markup / a11y | Render with the project's component-testing library and query by role/label; assert accessible names, states and design-system usage (semantic tokens, no raw colour values) |
| Config and infrastructure files | Assertions on the file contents |

When rendering isn't available, source assertions (read the file and `assert.match` the
required markup) are an acceptable fallback. Keep the regex specific enough that it fails if the
behaviour is removed.

## Acceptance-criteria traceability

- Every test name starts with the AC (or FR/NFR) it proves: `test("AC-3: export is disabled with no rows", …)`.
- Each AC has ≥ 1 test; a negative/edge case where the AC implies one.
- ACs that can't be unit-tested (visual fidelity, real network) are listed in the test report as
  **NOT TESTABLE (unit)** with manual verification steps.

## Rules

- No network, no real credentials, no timers/sleeps; fake `fetch` or the service client when needed.
- Deterministic: fixed dates (`new Date("2026-01-01T00:00:00Z")`), no reliance on test order.
- Shared fixtures live in one fixtures folder next to the tests.
- Never skip a test or mark it todo to hide a failure; never loosen an assertion to make it pass.
- A test that fails because the code is wrong is a **defect** for Step 4, not a test to edit.
