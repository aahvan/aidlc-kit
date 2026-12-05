# {{KEY}} — Requirements analysis (rev {{n}})

> Source: Jira {{KEY}} ({{type}}, {{status}}, priority {{priority}}) · Parent: {{epic}} · Read on {{YYYY-MM-DD}}

## 1. Goal

{{One or two sentences: who benefits and why. User story if given.}}

## 2. Acceptance criteria

| ID | Criterion (as testable statement) | Source | Status |
|----|-----------------------------------|--------|--------|
| AC-1 | {{…}} | Jira | Testable |
| AC-2 | {{…}} | PROPOSED | Needs confirmation |

## 3. Derived requirements

| ID | Requirement | From |
|----|-------------|------|
| FR-1 | {{…}} | AC-1 |
| NFR-1 | Works at 375 px and in dark mode | ui-ux-guidelines |

## 4. Scope

- **In scope:** {{…}}
- **Out of scope:** {{…}}

## 5. Affected areas (current code — no changes planned yet)

| Area | Files |
|------|-------|
| Page | `src/app/(admin)/…` |
| State | `src/store/…Slice.ts` |
| API | `src/app/api/…/route.ts` → `src/lib/…` → {{service}} |

## 6. UI impact

{{Yes/No}}. Screens / states needing design: {{…}}. Figma links in ticket: {{…}}

## 7. Dependencies, assumptions, risks

- **Dependencies:** {{linked tickets, backend endpoints, flags}}
- **Assumptions:** {{…}}
- **Risks:** {{…}}

## 8. Open questions

| ID | Question | For | Blocking? | Answer |
|----|----------|-----|-----------|--------|
| Q-1 | {{…}} | PO | Yes | |
