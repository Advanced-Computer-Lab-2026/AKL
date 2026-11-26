---
name: Jadwal
description: Schedule and advising system for GUC, on warm paper.
colors:
  cream: "#F0EAD2"
  cream-light: "#F8F4E4"
  pale-sage: "#DDE5B6"
  sage: "#ADC178"
  tan: "#A98467"
  espresso: "#45362D"
  card-brown: "#52423A"
  deep-brown: "#2F241E"
  brick-red: "#9E3B2A"
  terracotta: "#E8A691"
  status-green: "#556618"
  status-red: "#953F33"
  status-blue-tint: "#C2DBF0"
  status-blue-text: "#15364E"
typography:
  headline:
    fontFamily: "'Fraunces Variable', Georgia, serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.2
  title:
    fontFamily: "'Fraunces Variable', Georgia, serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "'Source Sans 3 Variable', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Source Sans 3 Variable', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
rounded:
  control: "6px"
  container: "8px"
  large: "12px"
  card: "16px"
  pill: "9999px"
spacing:
  field-gap: "20px"
  card-padding: "24px"
  page-gap: "24px"
components:
  button-primary:
    backgroundColor: "{colors.espresso}"
    textColor: "{colors.cream}"
    rounded: "{rounded.control}"
    height: "36px"
    padding: "0 12px"
  button-outline:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.espresso}"
    rounded: "{rounded.control}"
    height: "36px"
    padding: "0 12px"
  button-destructive:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.brick-red}"
    rounded: "{rounded.control}"
    height: "36px"
    padding: "0 12px"
  input:
    backgroundColor: "{colors.cream-light}"
    textColor: "{colors.espresso}"
    rounded: "{rounded.container}"
    height: "44px"
    padding: "0 12px"
  card:
    backgroundColor: "{colors.cream-light}"
    textColor: "{colors.espresso}"
    rounded: "{rounded.card}"
    padding: "24px"
  status-pill:
    backgroundColor: "{colors.pale-sage}"
    textColor: "{colors.espresso}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  sidebar-item-active:
    backgroundColor: "{colors.card-brown}"
    textColor: "{colors.cream}"
    rounded: "10px"
    padding: "10px 14px"
---

# Design System: Jadwal

## Overview

**Creative North Star: "The Paper Timetable"**

Jadwal looks like a well-kept timetable printed on warm paper. Surfaces are flat cream, edges are thin warm lines, corners are soft, and the weekly schedule is the thing every screen serves. The brand guide's own words set the bar: "Paper, not glass" and "calm enough for a timetable you look at every day".

Colour is quiet by default. Espresso carries text, buttons and the sidebar; sage and pale sage mark what is good, current or selected; tan is a small accent (the logo dot, the "now" line). Stronger colour appears only where it means something: a status, a decision, an error.

The look is defined in `frontend/docs/Jadwal-Brand-Guide.pdf` and implemented as CSS variables in `frontend/src/index.css`. Components read semantic tokens (`bg-card`, `text-muted-foreground`, `border-border`), never raw hex.

**Key Characteristics:**
- Flat warm surfaces, thin borders, no gradients.
- Serif headings (Fraunces) over a plain sans (Source Sans 3).
- Four user-selectable palettes; every screen works in all of them.
- The jeem diamond as the recurring motif: logo dot, empty states, loader.
- Calm, short motion that turns off for reduced-motion users.

## Colors

An earth palette: warm paper, soft greens and a deep espresso brown.

### Primary
- **Espresso** (`espresso`): logo, headings, body text, primary buttons, the default sidebar. On cream it reads at 9.6:1.

### Secondary
- **Sage** (`sage`): accent on dark surfaces, course blocks, focus rings, "on" and passed states.
- **Pale Sage** (`pale-sage`): secondary surfaces, tags and default pills, highlighted rows.

### Tertiary
- **Tan** (`tan`): the logo dot, the "now" line on the timetable, urgent pills. Decorative only; never put small text on it.

### Neutral
- **Cream** (`cream`): the page background, and text on dark surfaces.
- **Light Cream** (`cream-light`): cards, popovers and inputs on a cream page.
- **Card Brown** (`card-brown`) and **Deep Brown** (`deep-brown`): dark-mode cards and the dark-mode sidebar.
- **Brick Red** (`brick-red`) and **Terracotta** (`terracotta`): errors and failed results; terracotta replaces brick in dark mode.

### Status hues
The extended `--jd-*` scales in `index.css` (sage, apricot, brick, honey, teal, lake, iris, plum, bark; steps 50 to 950) exist for statuses and data that the five brand colours can't tell apart. In use today: green `--jd-sage-600` for "accepted" and the Accept button, red `--jd-brick-*` for rejection notes, blue `--jd-lake-100` with `--jd-lake-800` text for "Published". Tone rule from the stylesheet: espresso text on tints (100, 200), cream text on solids (600 and up), the 500 step for icons, borders and dots only.

### Named Rules
**The Token Rule.** Components use semantic tokens (`background`, `card`, `primary`, `muted-foreground`, `border`, `destructive`). Raw hex lives only in `index.css`.

**The Four Palettes Rule.** Espresso (default), light, sage and dark are set by `data-palette` on the root. Anything new must be checked in all four; the Tailwind `dark:` variant means the dark palette.

**The Tan Rule.** Tan marks one small thing at a time. It never fills a large area and never sits behind small text.

## Typography

**Display Font:** Fraunces Variable (with Georgia, serif)
**Body Font:** Source Sans 3 Variable (with system-ui, sans-serif)
**Arabic Font:** Noto Naskh Arabic (brand guide; used by the page loader, not bundled in the app)

**Character:** A warm calligraphic serif for names and headings over a plain, even sans for everything people read and operate.

### Hierarchy
- **Headline** (600, 1.875rem, Fraunces): page titles in `PageHeader`.
- **Title** (600, 1.25rem to 1.5rem, Fraunces): card titles in `SectionCard`, dialog titles, auth card titles.
- **Body** (400, 1rem, Source Sans 3): paragraphs, table cells, inputs.
- **Label** (600, 0.875rem, Source Sans 3): field labels, links, table headers.
- **Small** (600, 0.75rem): status pills; uppercase with wide tracking only for short definition-list captions.

### Named Rules
**The Serif-For-Names Rule.** Fraunces is for titles and the wordmark. Buttons, labels, tables and forms are always Source Sans 3.

**The Tabular Rule.** Numbers that line up in columns (IDs, hours, dates) use `tabular-nums`.

## Layout

A fixed 240px sidebar on the left from the `md` breakpoint, with page content beside it; on phones the sidebar becomes a mobile nav. Pages are a vertical stack with 20 to 24px gaps: a `PageHeader`, then a search and filter bar, then one `ListPanel` or a few `SectionCard`s. Wide tables scroll inside their panel with a set minimum width instead of squeezing. Auth pages have no sidebar.

## Elevation & Depth

Flat. Depth comes from tone and borders: a card is a slightly lighter surface with a 1px warm border on the page. Shadows are reserved for things that float above the page (menus, popovers, toasts), and dialogs use a 40% espresso backdrop and a border, with no shadow.

### Named Rules
**The Paper Rule.** No gradients, no glass, no glow. If something needs to stand out, change its tone or its border.

## Shapes

Soft and consistent. Radius follows role: 6px for controls (`rounded-control`), 8px for containers such as popovers and menus (`rounded-container`), 12px for dialogs and tables (`rounded-large`); cards and auth panels use 16px (`rounded-2xl`), and pills are fully round. A rounded element inside another takes the smaller radius. The one sharp shape is the jeem diamond.

## Components

### Buttons
- **Shape:** softly rounded (6px), 36px tall at `size="lg"`; the sign-in button is 44px.
- **Primary:** espresso with cream text; hover lightens to 80%. One per view.
- **Outline:** page-coloured with a warm border, for secondary actions.
- **Destructive:** brick-red text on a 10% brick tint; never a solid red block.
- **Accept:** `--jd-sage-600` with white text, only for accepting a decision.
- **Focus:** a 3px sage ring at 50%.

### Status pills
- **Style:** fully round, 12px semibold, `px-3 py-1`.
- **Tones:** default (pale sage), active (espresso), muted, on (sage), off (brick red); "Published" uses the lake tint.

### Cards and panels
- **Corner:** 16px. **Background:** `card`. **Border:** 1px `border`. **Shadow:** none. **Padding:** 20px, 24px from `sm`.

### Inputs
- **Style:** 44px tall, 8px radius, `input` border on a `card` background, 16px text, label above in 14px semibold.
- **Focus:** sage border and a 3px sage ring at 40%.
- **Error:** brick border and ring, message below in 14px.

### Navigation
- **Sidebar:** espresso by default (cream or sage in the other palettes), 16px items with a 10px radius; the active item is a lighter brown block in semibold.

### Feedback
- **Toasts** (sonner) carry every action result and request error. Inline `Alert` is only the neutral "info" note.
- **Dialogs:** centred card, 16px radius, Fraunces title, fades and scales in over 200ms.

### Motion
- **Speeds:** `--motion-fast` (150ms) for feedback, `--motion-medium` (250ms) for state changes, `--motion-slow` (400ms) for arrivals; one easing, `--ease-arrive`. All defined in `index.css`.
- **Pages:** the content area fades up when the sidebar changes page (`animate-page-in` on `main` in `AppShell`).
- **Lists:** `DataTable` rows arrive in a 30ms stagger, capped at the first eight (`animate-row-in`).
- **Opening a row:** use `TransitionLink` with a `sourceId`; the row's name glides into the next page's title (`PageHeader`), and `BackLink` cross-fades back. Built on the browser's View Transitions; browsers without it navigate normally.
- **Reduced motion:** entrances are `motion-safe:` only and view transitions are skipped; colour and opacity feedback stays.

### The jeem diamond
`DiamondMark` and the `Logo` dot: tan on light surfaces, sage on dark. Used for empty states and the page loader. It is the only ornament the system has.

## Do's and Don'ts

### Do:
- **Do** read colours from the semantic tokens and check every new screen in all four palettes.
- **Do** keep surfaces flat: tone and a 1px warm border, per The Paper Rule.
- **Do** use Fraunces for titles only and Source Sans 3 for everything operable.
- **Do** lead with the timetable when a screen has room to show the product.
- **Do** wrap motion in `motion-safe:` or give it a `motion-reduce:` fallback.
- **Do** reuse the shared components in `src/components/` before making a new one.

### Don't:
- **Don't** use gradients, glass effects or heavy shadows ("Paper, not glass").
- **Don't** recolour the J of the logo; only the dot changes (tan on light, sage on dark).
- **Don't** put small text on tan.
- **Don't** hard-code hex values in components.
- **Don't** show action results as inline banners; they are toasts.
