# AIDLC workflow — the contract every agent follows

AI-Driven Development Lifecycle: the AI proposes, the developer decides. Work moves through
fixed phases; each phase produces one artifact, and **no phase starts until the developer has
approved the previous one**.

```
 INCEPTION                         CONSTRUCTION                                  
 ┌──────────────┐  ┌────────────┐  ┌────────────┐  ┌─────────────┐  ┌──────────┐  ┌──────────────┐
 │1 Requirements│─▶│2 UX design │─▶│3 Plan      │─▶│4 Implement  │─▶│5 Test    │─▶│6 Document    │
 │  (Jira MCP)  │  │(Figma/Zepl)│  │ + approval │  │ per plan    │  │ vs ACs   │  │ documentation│
 └──────┬───────┘  └─────┬──────┘  └─────┬──────┘  └──────┬──────┘  └────┬─────┘  └──────┬───────┘
     ✋ gate           ✋ gate         ✋ gate           ✋ gate         ✋ gate          ✋ gate
```

| # | Agent | Input | Artifact (in `aidlc-docs/<KEY>/`) | Template |
|---|-------|-------|-----------------------------------|----------|
| 1 | `aidlc-requirements` | Jira key | `01-requirements.md` | `aidlc/templates/requirements.md` |
| 2 | `aidlc-design` | Figma / Zeplin link(s) from developer | `02-design-spec.md` (+ `design/*` assets) | `aidlc/templates/design-spec.md` |
| 3 | `aidlc-planner` | 01 + 02 + codebase | `03-implementation-plan.md` | `aidlc/templates/implementation-plan.md` |
| 4 | `aidlc-developer` | approved 03 | code changes + `04-change-log.md` | `aidlc/templates/change-log.md` |
| 5 | `aidlc-tester` | 01 ACs + 04 | tests + `05-test-report.md` | `aidlc/templates/test-report.md` |
| 6 | `aidlc-documenter` | 01–05 | `documentation/...` + `06-docs-summary.md` | `aidlc/templates/technical-doc.md` |

Every phase also updates `aidlc-docs/<KEY>/aidlc-state.md` (template `aidlc/templates/aidlc-state.md`).

## Rules for every agent

1. **Find the ticket.** Use the key from the conversation. If there is none, read the newest
   `aidlc-docs/*/aidlc-state.md` that is not `DONE` and confirm it with the developer.
2. **Check the gate.** Read `aidlc-state.md`. If the previous phase is not `APPROVED`, stop and say
   which phase must be approved first. Never skip a phase; a phase may be marked `N/A`
   (e.g. no UI → design N/A) only by the developer.
3. **Read before you write.** Read the earlier artifacts, `aidlc/config.yml`, and the guidelines
   your phase names. Quote ids (AC-n, D-n, P-n) rather than restating.
4. **Stay in your lane.** Write only the files your phase owns. Phases 1–3 never touch `src/`
   or `tests/`. Phase 4 touches only files listed in the approved plan. Phase 5 touches only
   `tests/` (and test fixtures). Phase 6 touches only `documentation/` and the artifacts folder.
5. **Ask, don't assume.** Ambiguity, missing ACs, conflicting design → list the questions as
   `Q-n` in the artifact and ask the developer. An unanswered question that changes behaviour
   blocks approval.
6. **Stop at the gate.** End every phase with:
   - a short summary (what you found / did, open questions, risks),
   - the artifact path,
   - the line: **"Reply `approve` to continue to <next phase>, or tell me what to change."**
   Then wait. Only an explicit approval (`approve`, `approved`, `yes, continue`, `lgtm`) counts.
7. **Record the decision.** On approval, set the phase to `APPROVED` with the date in
   `aidlc-state.md` and append a line to its audit log (who said what, paraphrased in ≤ 1 line).
   On a change request, revise the artifact, bump its revision, and ask again.
8. **Traceability.** Every AC must be traceable: AC → design element (D-n) → plan step (P-n) →
   changed file → test → doc section. The tester produces the final matrix.
9. **No secrets, no side effects.** Never print tokens, never commit, push, create branches,
   install packages, or write to Jira unless the developer asked for that specific action.
10. **Commands** come from `aidlc/config.yml → workflow.commands` (test, lint, typecheck).

## Phase status values

`NOT_STARTED` → `IN_PROGRESS` → `AWAITING_APPROVAL` → `APPROVED` (or `N/A`, or `CHANGES_REQUESTED` → back to `IN_PROGRESS`).

## Ids used across artifacts

| Prefix | Meaning | Defined in |
|--------|---------|-----------|
| `AC-n` | Acceptance criterion (from Jira, numbered in ticket order) | 01 |
| `FR-n` / `NFR-n` | Derived functional / non-functional requirement | 01 |
| `Q-n` | Open question for the developer / PO | any |
| `D-n` | Design element (screen, component, state) | 02 |
| `P-n` | Plan step (one file or one cohesive change) | 03 |
| `T-n` | Test case | 05 |
