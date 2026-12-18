# {{KEY}} — UX design spec (rev {{n}})

> Source: {{Figma | Zeplin}} · {{file / project name}} · {{links}} · version {{Figma file version / Zeplin screen version}} · Guidelines: {{link or "repo ui-ux-guidelines.md"}}

## 1. Screens & frames

| ID | Screen / state | Design node (Figma node-id / Zeplin screen) | Link | Satisfies |
|----|----------------|--------------------------------------------|------|-----------|
| D-1 | {{Revenue page — export button}} | `12:345` | {{figma.com/design/…?node-id=12-345}} | AC-1 |
| D-2 | {{Export — empty state}} | `revenue-empty` | {{app.zeplin.io/project/…/screen/…}} | AC-3 |

Assets downloaded to `design/` (Zeplin): {{none | file → layer}}

## 2. Component mapping

| ID | Design component / layer | Code component | Variant / props | New? |
|----|------------------------|----------------|-----------------|------|
| D-1.1 | Button / Primary | `src/components/ui/button` | `variant="primary" size="sm"` | reuse |

## 3. Token mapping

| Design value (and its Figma variable / Zeplin token name) | Where | Token / class |
|-------------|-------|---------------|
| `#303e4e` fill | primary button | `bg-action` |
| Source Sans 3 / 600 / 20 | card title | `font-sans font-semibold text-xl` |
| gap 16, padding 24 | card | `gap-4 p-6` |

Unmatched values: {{→ Q-n}}

## 4. Layout & responsive behaviour

{{desktop → tablet → 375 px; what wraps, scrolls, hides}}

## 5. Interaction & states

| Element | Default | Hover/focus | Loading | Empty | Error | Disabled |
|---------|---------|-------------|---------|-------|-------|----------|

## 6. Accessibility

{{labels, roles, focus order, contrast checks, announcements}}

## 7. Dark mode

{{any element needing attention}}

## 8. Designer notes (Figma comments / Zeplin annotations)

{{…}}

## 9. Conflicts & open questions

| ID | Issue | For | Blocking? | Answer |
|----|-------|-----|-----------|--------|
