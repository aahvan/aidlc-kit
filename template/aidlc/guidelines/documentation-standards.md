# Documentation standards (sample — edit to match your team)

Used by: **aidlc-documenter** (Step 6).

## Where

```
documentation/
  README.md             ← index: one line per page, grouped by area
  CHANGELOG.md          ← newest first: date · ticket · one line
  <area>/<feature>.md   ← one page per feature (revenue, billing, auth, personas, platform, …)
```

`aidlc-docs/<KEY>/` holds the *process* artifacts (requirements, plan, test report);
`documentation/` holds the *product* knowledge that outlives the ticket. Link, don't copy.

## Page structure

Use `aidlc/templates/technical-doc.md`. Required sections: Overview · Behaviour (by AC) ·
Architecture & data flow · API contract · State · Configuration & access · UI · Testing ·
Operations · Change history · References. Omit a section only if it truly doesn't apply — write
"n/a" with the reason.

## Style

- Written for a developer joining the team in six months: what it does, where the code is, how
  to change it safely.
- Present tense, active voice, short paragraphs, sentence-case headings.
- Code paths as `src/...` relative links; symbols in backticks.
- Mermaid for flows with more than three hops (`sequenceDiagram` or `flowchart LR`).
- Every claim matches the current code. If unsure, read the code again — don't copy the plan.
- No secrets, tokens, personal data, or customer names. Env vars by name only.

## Updating

- Existing page → edit in place and add a Change history row (date, ticket, summary).
- Removed behaviour → delete it from the page (history keeps the record).
- Always update `README.md` (index) and `CHANGELOG.md`.
