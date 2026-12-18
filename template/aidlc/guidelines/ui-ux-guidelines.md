# UI / UX guidelines (sample — edit to match your design system)

Used by: **aidlc-design** (Step 2) to map Figma / Zeplin designs onto code, **aidlc-developer** (Step 4) to build it,
**aidlc-tester** (Step 5) for a11y/token checks.

## Design tokens — never raw values

Tokens come from the `@seedup/tokens` package (`node_modules/@seedup/tokens/tokens.css`),
imported in `src/app/globals.css`. Use the semantic Tailwind classes, not hex or palette shades,
in feature code.

| Design intent (Figma / Zeplin) | Token / class | Notes |
|--------------|---------------|-------|
| Primary action background | `bg-action`, hover `bg-action-hover`, text `text-on-action` | Primary buttons only |
| Body text | `text-ink` | |
| Secondary text | `text-ink-muted` | |
| Page / card background | `bg-surface`, `bg-surface-raised`, `bg-surface-sunken` | |
| Borders | `border-border`, `ring-border-strong` | |
| Status | `text-success`, `text-warning`, `text-danger` | Pair colour with text/icon — never colour alone |
| Focus | `--focus-ring` | Visible focus on every interactive element |
| Radius | `rounded-sm` (`--radius-sm`), `rounded-full` | |
| Spacing | Tailwind scale matching `--space-1…16` | Off-scale design values → ask the designer |
| Fonts | `--font-sans` (UI), `--font-slab` / `--font-serif` (headings as designed) | |

A design colour with no matching token is a **question for the designer**, not a new hex value.

## Components

Reuse before creating: `src/components/ui` (button, input, modal, table, tabs, badge, alert,
dropdown, tooltip, skeleton, toggle…), `src/components/form`, `src/components/common`
(StageHeader, PageBreadCrumb, ComponentCard). A design component maps to one of these unless the
design spec marks it **NEW** with a reason.

## Layout & responsiveness

- Works at **375 px** wide: wrap, don't truncate essential content; tables scroll horizontally.
- Figma auto-layout → flex (`flex-row`/`flex-col`, `gap-*`, `p-*`). Fixed Figma widths → max-widths or fluid.
- One `<main>` per page — it comes from the admin layout; pages don't add another.

## Dark mode

Every screen works in light and dark (`ThemeContext`). Semantic tokens handle this; anything
hard-coded will break it.

## Accessibility (WCAG 2.2 AA)

- Icon-only buttons have `aria-label`; form fields have a visible `<label>` (or `aria-labelledby`).
- Text contrast ≥ 4.5:1 (3:1 for large text and UI boundaries).
- Keyboard: logical tab order, visible focus, Escape closes modals, focus returns to the trigger.
- Announce async results (saved, failed) with an `aria-live` region or the existing alert component.
- Breadcrumbs don't repeat the page `<h1>`.

## States every screen must define

Loading (skeleton, not spinner-only for content), empty (what to do next), error (what happened
+ retry), disabled (and why), success feedback, paywalled/limited (via the global 402 handling).

## Charts

ApexCharts for new charts; colours from tokens; every chart has a text alternative (title +
summary or data table).

## Copy

Sentence case, plain language, verbs on buttons ("Export CSV", not "OK"). Error messages say
what happened and what to do.
