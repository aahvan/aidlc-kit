# {{KEY}} — Implementation plan (rev {{n}})

> Inputs: 01-requirements.md (rev {{n}}), 02-design-spec.md (rev {{n}} / N/A)

## 1. Approach

{{3–6 sentences. Which pattern from design-patterns.md. Reference feature followed: `…`.}}
{{Alternative considered (optional, max one) and why not.}}

## 2. Change list

| P | Action | File | What changes | AC / D | Impact |
|---|--------|------|--------------|--------|--------|
| P-1 | CREATE | `{{path/to/helper}}` | {{pure helper …}} | AC-2 | low |
| P-2 | MODIFY | `{{path/to/state}}` | {{action + state flag}} | AC-1 | low |
| P-3 | MODIFY | `{{path/to/api-route}}` | {{…}} | AC-1 | ⚠ HIGH — {{why}} |

### Change details

**P-2 — `{{path/to/state}}`**
```ts
// before
…
// after (sketch)
…
```

## 3. ⚠ High-impact changes

{{auth, billing/entitlements, middleware, env, shared components, API shape — what could break, how we'll know}}

## 4. Tests to add (Step 5)

| AC | Test file | Kind (logic / source assertion / manual) |
|----|-----------|------------------------------------------|

## 5. Documentation (Step 6)

`documentation/{{area}}/{{feature}}.md` — {{new / update}}

## 6. Other

- New dependencies: {{none}}
- Env / config: {{none}}
- Rollback: {{revert commit; no data migration}}
- Not changing: {{…}}
- Order of work: P-1 → P-2 → …

## 7. Coverage check

All ACs mapped: {{yes / list gaps}}

## 8. Approval

- Status: AWAITING_APPROVAL
- Approved by developer on: {{date}} · Exclusions: {{none}}
