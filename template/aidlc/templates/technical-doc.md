# {{Feature name}}

> Area: {{area}} · Introduced: {{KEY}} ({{YYYY-MM-DD}}) · Owner: {{team}}

## Overview

{{What it does and for whom, in 2–4 sentences.}}

## Behaviour

| AC | Behaviour |
|----|-----------|
| AC-1 | {{…}} |

## Architecture & data flow

```mermaid
sequenceDiagram
  participant UI as {{Component}}
  participant S as {{slice}}
  participant R as /api/{{resource}}
  participant L as src/lib/{{client}}
  participant B as {{service}}
  UI->>S: dispatch({{thunk}})
  S->>R: fetch
  R->>L: forward with user token
  L->>B: {{METHOD path}}
```

Key files:
- `src/…` — {{role}}

## API contract

`{{METHOD}} /api/{{resource}}` — query/body: {{…}}

| Status | When | Body |
|--------|------|------|
| 200 | | |
| 400 | | `{ error }` |

## State

{{slice name, state shape, persisted?}}

## Configuration & access

- Env vars: {{names only}}
- Entitlement / plan: {{hasFeature("…") / none}}

## UI

Design: {{Figma / Zeplin link}} · Components: {{…}} · Tokens: {{…}} · A11y: {{…}}

## Testing

- Run: `npm run test:unit` (`tests/{{feature}}.test.js`)
- Covered: {{ACs}} · Manual checks: {{…}}

## Operations

{{logs, failure modes, what the user sees when the backend is down, rollback}}

## Change history

| Date | Ticket | Change |
|------|--------|--------|
| {{YYYY-MM-DD}} | {{KEY}} | Introduced |

## References

- Jira: {{url}} · AIDLC artifacts: `aidlc-docs/{{KEY}}/`
