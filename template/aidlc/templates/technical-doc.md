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
  participant S as {{state / data layer}}
  participant A as {{API route / controller}}
  participant B as {{service}}
  UI->>S: {{action / query}}
  S->>A: {{METHOD path}}
  A->>B: {{call}}
```

Key files:
- `src/…` — {{role}}

## API contract

`{{METHOD}} {{path}}` — query/body: {{…}}

| Status | When | Body |
|--------|------|------|
| 200 | | |
| 400 | | `{ error }` |

## State

{{where the state lives (store, context, server cache), its shape, persisted?}}

## Configuration & access

- Env vars: {{names only}}
- Access / permissions: {{role, plan or feature flag required / none}}

## UI

Design: {{Figma / Zeplin link}} · Components: {{…}} · Tokens: {{…}} · A11y: {{…}}

## Testing

- Run: {{command to run this feature's tests}} (`{{test file}}`)
- Covered: {{ACs}} · Manual checks: {{…}}

## Operations

{{logs, failure modes, what the user sees when the backend is down, rollback}}

## Change history

| Date | Ticket | Change |
|------|--------|--------|
| {{YYYY-MM-DD}} | {{KEY}} | Introduced |

## References

- Jira: {{url}} · AIDLC artifacts: `aidlc-docs/{{KEY}}/`
