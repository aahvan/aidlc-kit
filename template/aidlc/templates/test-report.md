# {{KEY}} — Test report (rev {{n}})

## 1. Test inventory

| T | File | Test name | Kind |
|---|------|-----------|------|
| T-1 | `tests/{{feature}}.test.js` | `AC-1: …` | logic |
| T-2 | `tests/{{feature}}.test.js` | `AC-1: … (no data)` | logic, negative |

## 2. Traceability matrix

| AC | Design | Plan | Changed files | Tests | Result |
|----|--------|------|---------------|-------|--------|
| AC-1 | D-1 | P-2, P-3 | `src/…` | T-1, T-2 | PASS |
| AC-4 | D-3 | P-5 | `src/…` | — | NOT TESTABLE (unit): visual — see manual checks |

## 3. Results

- New tests: {{X}} pass / {{Y}} fail
- Full suite (`npm run test:unit`): {{X}} pass / {{Y}} fail · regressions: {{none}}

## 4. Defects

| ID | AC | Expected | Actual | Location |
|----|----|----------|--------|----------|

## 5. Manual checks still needed

1. {{e.g. Open /model/revenue at 375 px in dark mode; Export button visible and labelled}}

## 6. Untested risks

{{…}}
