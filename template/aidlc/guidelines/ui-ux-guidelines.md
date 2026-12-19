# UI / UX guidelines (sample — edit to match your design system)

Used by: **aidlc-design** (Step 2) to map Figma / Zeplin designs onto code, **aidlc-developer** (Step 4) to build it,
**aidlc-tester** (Step 5) for a11y/token checks.

Our design system is **Robin**, built on **Chakra UI v3** and documented in **zeroheight**.
How to structure UI code (system, recipes, compound components) is in `design-patterns.md` §3.
This file covers how designs map onto Robin and what every screen must meet.

## Sources of truth

| Question | Source |
|----------|--------|
| Which component, when to use it, its status (ready / in progress / deprecated) | Robin on zeroheight |
| Token names and values, component variants | `src/theme/` (Chakra system), synced from Figma |
| Visual design for a ticket | Figma / Zeplin frames linked in the ticket |

If they disagree, zeroheight wins on usage and `src/theme/` wins on values. Report the mismatch
to the design-system owners. Don't work around it in the feature.

## Design tokens: semantic only, never raw values

Feature code uses Robin **semantic tokens** through Chakra style props. Never use hex values, px
values or primitive palette shades (`robin.500`, `gray.700`). `strictTokens` makes raw values a
type error.

| Design intent (Figma / Zeplin) | Robin token (style prop) | Notes |
|--------------|---------------|-------|
| Primary action | `<Button colorPalette="robin">` → `colorPalette.solid` / `colorPalette.contrast` | Primary buttons only. Use the recipe, not hand-set colours |
| Body text | `color="fg"` | |
| Secondary text | `color="fg.muted"`, `fg.subtle` for tertiary | |
| Page / card background | `bg="bg"`, `bg.subtle` (raised areas), `bg.muted` (sunken / wells), `bg.panel` (overlays) | |
| Borders | `borderColor="border"`, `border.muted`, `border.emphasized` | |
| Status | `colorPalette="green" \| "orange" \| "red" \| "blue"` on Alert / Badge / Status, or `fg.success`, `fg.warning`, `fg.error`, `fg.info` | Pair colour with text or an icon. Never use colour alone |
| Focus | `focusRing` / `focusVisibleRing` (from `colorPalette.focusRing`) | Visible focus on every interactive element. Never `outline: none` |
| Radius | `rounded="l1" \| "l2" \| "l3"`, `rounded="full"` | Recipes set radii. Override only if the design names a token |
| Spacing | `gap`, `p`, `m` on the token scale (`"1"`…`"16"`) | Off-scale design values → ask the designer |
| Typography | `textStyle="sm" \| "md" \| …`, `fontFamily="body" \| "heading"`, `<Heading size>` | Don't set `fontSize` + `lineHeight` by hand |
| Elevation | `shadow="xs" \| "sm" \| "md" \| "lg"` | |
| Layer order | `zIndex="dropdown" \| "modal" \| "toast"…` | Never use numbers |

A design colour, size or spacing value with no matching token is a **question for the
designer**. It is not a new hex value, and not a new token added inside a feature ticket.

## Components

- Reuse before creating. A design component maps to a **ready** Robin component (Button, Field,
  Input, NativeSelect, Select, Checkbox, Switch, Dialog, Drawer, Popover, Menu, Tooltip, Tabs,
  Table, Card, Badge, Alert, Toast, Skeleton, Steps, Breadcrumb, Pagination…). The project's
  snippet wrappers are in `src/components/ui/`. App compositions are in
  `src/components/common/`.
- A Figma component variant maps to a **recipe variant** (`variant`, `size`, `colorPalette`). If the
  variant doesn't exist, the design spec marks it **NEW variant** and it goes to design-system
  review. It is never a one-off style override.
- A component that isn't in Robin is marked **NEW** in the design spec with a reason. It follows
  the Robin lifecycle (`design-patterns.md` §3.6).
- Don't use **deprecated** components. Use the replacement named on its zeroheight page.

## Layout & responsiveness

- Works at **375 px** wide: wrap, don't truncate essential content; tables scroll horizontally
  (`Table.ScrollArea`).
- Figma auto-layout → `Stack` / `HStack` / `VStack` / `Flex` with `gap` and `p`. Grids → `Grid` /
  `SimpleGrid`. Fixed Figma widths → `maxW` tokens or fluid widths.
- Responsive values use Chakra breakpoints (`base`, `sm`, `md`, `lg`, `xl`, `2xl`) in object syntax:
  `direction={{ base: "column", md: "row" }}`. Use `hideFrom` / `hideBelow` to show or hide
  content. Don't use media queries in features.
- One `<main>` per page. It comes from the admin layout, so pages don't add another.

## Colour mode (light & dark)

Every screen works in light and dark. Colour mode comes from the Robin `Provider` (Chakra
`ColorModeProvider`, backed by `next-themes`, `class` strategy). Toggle it with the
`ColorModeButton` snippet.

- Semantic tokens switch automatically. Features never write `_dark` colour overrides.
- Don't read colour mode during SSR (`useColorModeValue` causes hydration mismatches). If you
  must branch on it, use `ClientOnly`.
- Check both modes. Anything hard-coded will break one of them.

## Accessibility (WCAG 2.2 AA)

Robin components handle the keyboard and ARIA for their own parts, such as focus trap and
Escape in `Dialog`, and roving focus in `Tabs` and `Menu`. Keep them by using the compound parts
(`X.Trigger`, `X.CloseTrigger`) and `asChild`, rather than plain `<div onClick>`.

- Icon-only buttons (`IconButton`, `CloseButton`) have an `aria-label`. Every form control sits in
  `Field.Root` with a `Field.Label`, with errors in `Field.ErrorText` and `invalid` on the root.
- Text contrast ≥ 4.5:1 (3:1 for large text and UI boundaries). Robin semantic token pairs
  (`fg` on `bg*`, `colorPalette.contrast` on `colorPalette.solid`) meet this. Custom pairings
  need checking.
- Keyboard: logical tab order, visible focus, Escape closes overlays, focus returns to the trigger.
- Target size ≥ 24×24 px (Robin `size="sm"` and above meet this).
- Announce async results (saved, failed) with `toaster` or `Alert`, and use `aria-live` for
  inline updates.
- Respect `prefers-reduced-motion`. Use Robin animation tokens only.
- Breadcrumbs don't repeat the page `<h1>`.

## States every screen must define

Loading (`Skeleton` / `SkeletonText`, not spinner-only for content), empty (`EmptyState`: what to
do next), error (`Alert` with `status="error"`: what happened + retry), disabled (and why,
using `Tooltip`), success feedback (`toaster`), and limited access (if the product has plans or permissions).

## Charts

ApexCharts for new charts. Series colours come from Robin tokens at runtime, through
`system.token.var("colors.<semantic>")` or the chart palette in `src/theme/`. Never use hex values.
Every chart has a text alternative (title + summary, or a data table).

## Copy

Sentence case, plain language, verbs on buttons ("Export CSV", not "OK"). Error messages say
what happened and what to do. Follow Robin's content guidelines on zeroheight where they exist.
