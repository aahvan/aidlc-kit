# {{KEY}} — UX design spec (rev {{n}})

> Figma: {{file name}} · {{links}} · version {{lastModified}} · Guidelines: {{link or "repo ui-ux-guidelines.md"}}

## 1. Screens & frames

| ID | Screen / state | Figma node | Reference image | Satisfies |
|----|----------------|-----------|-----------------|-----------|
| D-1 | {{Revenue page — export button}} | `12:345` | `design/12-345.png` | AC-1 |
| D-2 | {{Export — empty state}} | `12:400` | | AC-3 |

## 2. Component mapping

| ID | Figma component / layer | Code component | Variant / props | New? |
|----|------------------------|----------------|-----------------|------|
| D-1.1 | Button / Primary | `src/components/ui/button` | `variant="primary" size="sm"` | reuse |

## 3. Token mapping

| Figma value | Where | Token / class |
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

## 8. Designer notes (Figma comments)

{{…}}

## 9. Conflicts & open questions

| ID | Issue | For | Blocking? | Answer |
|----|-------|-----|-----------|--------|
