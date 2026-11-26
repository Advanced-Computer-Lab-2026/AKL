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

# Jadwal Frontend & Design System Conventions

This document is the authoritative standard for all frontend engineering and visual design across the **Jadwal** application. It merges the codebase architecture rules, React conventions, and the complete design system into a single source of truth.

---

# Part I: Code & Architecture Conventions

## 1. Directory Structure

```text
src/
  features/<feature-name>/
    components/   # Presentation and interaction components used only by this feature
    hooks/        # State and lifecycle hooks used only by this feature
    api.ts        # Pure API client functions for this feature
    labels.ts     # Formatting helpers, status labels, enum-to-human mappings
    types.ts      # TypeScript interfaces and types for this feature
    index.ts      # Public barrel export (only symbols consumed by pages or other modules)
  components/     # Shared, reusable application-wide UI primitives
    ui/           # Base-UI / shadcn building blocks (button, popover, dialog, sonner)
  hooks/          # Shared reusable hooks (useAuth, usePalette, useClientPagination)
  lib/            # Shared utilities (api client, navigation routes, preferences, session)
  pages/          # Thin route screens that compose features and page-level layouts
```

### Module Boundaries

- **Group by feature, not by file type.** Keep feature logic encapsulated inside `src/features/<feature>/`.
- **A feature must not import directly from another feature's internal folders.** If two features share code, promote that code to `components/`, `hooks/`, or `lib/`.
- **Import feature code only through its `index.ts` barrel export.** Never deep-import into `src/features/<feature>/components/...` from outside the feature.
- **Pages are thin composition layers.** Pages orchestrate route parameters, fetch wrappers (`useApiResource`), and render layout sections. Complex forms, tables, and interaction logic belong in feature components.

---

## 2. Components

- **One component, one job.** If a component's responsibility cannot be described in one simple sentence without "and", split it.
- **Extract reusable components.** When identical or near-identical markup appears in two places, extract it. Place it in `components/` if shared across multiple features, or inside `features/<feature>/components/` if local.
- **Keep files under ~300 lines.** When a file approaches 300 lines, extract sub-components or move state logic into custom hooks. Only exceed this limit when splitting hurts readability (e.g., a large static data table or config object), and document the reason with a comment.
- **Keep functions small.** Aim for under ~50 lines per component body. Extract non-trivial data transformations and calculations to helper functions or hooks.
- **One exported component per file.** Name the file after the exported component (`NotificationRow.tsx` exports `NotificationRow`).
- **Function components and named exports only.** Prefer `export function ComponentName() { ... }` over default exports (except top-level lazy route pages where required). No class components.
- **Prefer composition (`children`, slots) over boolean prop accumulation.** If a component accepts five or more boolean flag props, refactor it into composable slots or sub-components.
- **Never define a component inside another component.** Nested component definitions remount on every parent render, discarding local state and DOM focus.
- **Wrap shadcn / Base-UI primitives.** Do not edit files in `components/ui/` casually. Wrap them in feature components or extend them via Tailwind utility classes and CSS variables.

---

## 3. Props & TypeScript

- **Strict TypeScript without `any`.** Use `strict: true` and `verbatimModuleSyntax: true`. Never use `any`; use `unknown` and narrow it with type guards.
- **Structured Prop Typing:** Type props with an interface named `<Component>Props` (`interface NotificationRowProps { ... }`).
- **Destructure props in signature:** Always destructure props in the function signature for clarity and default value assignment.
- **Never mirror props into local state.** Avoid `const [val, setVal] = useState(props.val)`. Compute values directly during render. If state must reset on prop change, use a React `key` at the parent level.
- **Pass minimal required data.** Pass primitive identifiers or specific slices rather than monolithic parent objects whenever feasible.

---

## 4. Hooks & Effects

- **Strict adherence to the Rules of Hooks:** Call hooks only at the top level of function components or custom hooks. Never call hooks inside conditions, loops, or nested callbacks, and always place them before any early return.
- **Custom Hook Naming:** Custom hooks must start with `use` and carry clear, intention-revealing names (`useDirectoryStudents`, `useSidebarMode`).
- **Extract business logic into custom hooks:** Separate presentation from logic. Data fetching, form state, and browser listeners belong in custom hooks; JSX belongs in components.
- **Minimize Effects:** Do not use `useEffect` for data transformation or calculations that can be derived during render. Use Effects strictly to synchronize with external systems (network, DOM listeners, timers, storage events).
- **Mandatory Cleanup:** Every Effect that subscribes to an external listener, timer, or interval must return a cleanup function. List all reactive dependencies honestly in dependency arrays; never silence ESLint rules.
- **Pragmatic Memoization:** Do not wrap functions and objects in `useCallback` or `useMemo` by default. Apply them only for expensive computations or when reference stability is required by downstream dependency arrays or memoized children.

---

## 5. State Management

- **Local State First:** Keep state as close to where it is used as possible. Lift state to a common ancestor only when multiple sibling components must stay in sync.
- **Derive state during render:** Store the minimal raw state. Derive counts, filtered lists, active selections, and validation errors inline during render.
- **Immutable Updates:** Never mutate state in place. Always return new objects or arrays (`[...items]`, `{ ...prev, key: value }`).
- **Context for App-Wide, Low-Frequency Data:** Reserve React Context for global, low-frequency data (authentication user session, active theme palette). Do not use Context as a high-frequency event bus.
- **Server Data Separation:** Manage remote data with dedicated resource hooks (`useApiResource`) and client/server pagination helpers (`useClientPagination`, `useServerSortedPage`).

---

## 6. Purity, Rendering & Feedback

- **Pure Rendering:** Components and hooks must be pure functions with respect to props and state. Rendering must never cause side effects, mutate global variables, or trigger HTTP calls directly.
- **Stable Keys for Lists:** List items require stable, unique keys (e.g., `item.id` or `item._id`). Never use array indices as keys for lists that can reorder, filter, insert, or delete.
- **Explicit Three-State Rendering:** Every asynchronous view must handle and display loading, empty, and error states gracefully:
  - Loading: `<IconLoader />` or skeleton indicators.
  - Empty: `<ListEmptyState message="..." />` with an actionable button when appropriate.
  - Error: User-friendly feedback with retry action (`<Button onClick={retry}>Try again</Button>`).

---

## 7. Naming Conventions

| Entity                              | Convention                             | Example                                                     |
| :---------------------------------- | :------------------------------------- | :---------------------------------------------------------- |
| Component, Context, Type, Interface | `PascalCase`                           | `NotificationRow`, `AuthContext`, `StudentProfile`          |
| Component File                      | `PascalCase.tsx`                       | `NotificationRow.tsx`, `StudentDirectoryTable.tsx`          |
| shadcn Primitive File               | `kebab-case.tsx`                       | `button.tsx`, `popover.tsx`, `sonner.tsx`                   |
| Hook Function & File                | `camelCase` (prefixed with `use`)      | `useSidebarMode`, `useSidebarMode.ts`                       |
| Utility Function, Variable, Helper  | `camelCase`                            | `formatTerm`, `isSystemNotification`, `token`               |
| Constant & Frozen Enum Values       | `UPPER_SNAKE_CASE`                     | `DEFAULT_LIST_PAGE_SIZE`, `NOTIFICATION_POPUPS_STORAGE_KEY` |
| Event Handler Prop                  | `on<Event>`                            | `onMarkRead`, `onPageChange`, `onToggle`                    |
| Internal Event Handler Function     | `handle<Event>`                        | `handleOpenTarget`, `handleSubmit`, `handleSearch`          |
| Boolean Flag / Variable             | `is<Adj>`, `has<Noun>`, `should<Verb>` | `isOpen`, `hasLoaded`, `isRead`, `canEdit`                  |

---

## 8. Accessibility (A11y) & Usability

- **Semantic HTML First:** Use `<button>`, `<nav>`, `<main>`, `<header>`, `<footer>`, `<section>`, `<ul>`, `<li>`, and `<dl>` before defaulting to generic `<div>` containers.
- **Forms & Inputs:** Every form control must have an associated `<label>` (or explicit `aria-label`). Error messages must be linked via `aria-describedby` or live regions.
- **Icon-Only Buttons:** Any button rendering an icon without visible text must carry an informative `aria-label` and `title` (e.g., `<Button aria-label="Notifications (3 unread)" ... />`).
- **Keyboard Operability:** All interactive components (menus, dialogs, popovers, table rows) must be fully navigable using `Tab`, `Enter`, `Space`, and `Escape`. Focus outlines use a visible 3px ring (`focus-visible:ring-3 focus-visible:ring-ring/50`).
- **Live Regions:** Dynamic status announcements and unread counts use `aria-live="polite"` or `aria-atomic="true"`.

---

## 9. Code Hygiene

- **Module Aliases:** Always use `@/` alias for imports pointing outside the current directory (mapped to `./src/*`). Relative imports (`./`, `../`) are permitted only within the same local folder.
- **No Dead Code:** Eliminate unused imports, commented-out dead code, and obsolete test hooks.
- **No Console Logging:** Strip all `console.log` statements before committing code. Use structured error boundaries and UI error states instead.
- **Sanitized API Calls:** Never hard-code absolute backend API URLs. All network communication routes through `apiRequest` in `@/lib/api` targeting the `/api` proxy.

---

# Part II: Jadwal Design System & Visual Standards

## 10. Creative North Star: "The Paper Timetable"

**Jadwal looks like a well-kept timetable printed on warm paper.** Surfaces are flat cream, borders are thin warm lines, corners are soft, and the weekly schedule grid is the central product experience.

- **Paper, Not Glass:** Surfaces are solid, flat, and tactile. Do not introduce glassmorphic blurs, translucent blurs, heavy drop shadows, or gradient backgrounds.
- **Quiet Calm:** The application interface is calm enough to live on screen all day. Primary espresso and soft sage carry structure; high-contrast amber and brick-red accents are reserved strictly for statuses, blockers, decisions, and warnings.
- **Generous Rhythm:** Consistent vertical spacing (`gap-5` to `gap-6`), generous card padding (`p-4` to `p-6`), and clear typography hierarchies prevent cognitive overload.

---

## 11. Color System & Palettes

All colors are controlled via CSS variables in `src/index.css` and mapped to Tailwind semantic tokens. Components must **never** hard-code hex color values.

### Core Semantic Roles

| Token                                        | Theme Default                                  | Usage                                                                           |
| :------------------------------------------- | :--------------------------------------------- | :------------------------------------------------------------------------------ |
| `bg-background` / `text-foreground`          | Cream (`#F0EAD2`) / Espresso (`#45362D`)       | Main screen background and primary high-contrast text (contrast ratio > 9.5:1). |
| `bg-card` / `text-card-foreground`           | Light Cream (`#F8F4E4`) / Espresso (`#45362D`) | Card panels, dropdown popovers, modals, and container surfaces.                 |
| `border-border`                              | Warm Line (`#DDE5B6` / `#45362D24`)            | Thin 1px structural dividing lines and container borders.                       |
| `bg-primary` / `text-primary-foreground`     | Espresso (`#45362D`) / Cream (`#F0EAD2`)       | Primary actions, selected table pills, and left accent indicators.              |
| `bg-secondary` / `text-secondary-foreground` | Pale Sage (`#DDE5B6`) / Espresso (`#45362D`)   | Secondary interactive surfaces and neutral status chips.                        |
| `bg-muted` / `text-muted-foreground`         | Muted Tint / Espresso 70%                      | Secondary metadata, timestamps, input placeholders, and inactive chips.         |
| `bg-failed` / `text-failed-foreground`       | Brick Red (`#9E3B2A`) / Cream                  | Destructive actions (Log out), error alerts, and critical warnings.             |
| `bg-passed` / `text-passed-foreground`       | Deep Sage (`#556618`) / Cream                  | Approved schedules, verified courses, and successful operations.                |
| `bg-pill-urgent`                             | Tan (`#A98467`) / High-contrast text           | Urgent deadlines, blocking steps, and time-sensitive reminders.                 |

### The Extended Status Scales (`--jd-*`)

The main palette is the green, brown and beige brand set (sage, tan, espresso, cream). The extended scales below are a separate, supporting palette for status colours and schedule blocks. Keep them earthy and muted (low saturation, like the browns and greens) so a new hue never looks louder than the main palette.

The `--jd-*` scales in `src/index.css` (sage, apricot, brick, honey, teal, eucalyptus, stone, clay, bark) provide accessible shades for calendar slot visualization and complex workflow states:

- **Tints (100, 200, 300):** Background chips and schedule blocks with espresso text.
- **Solids (600, 700, 800):** Foreground icons, accents, and high-emphasis indicators.

### Named Color Rules

1. **The Token Rule:** Components read semantic classes (`bg-card`, `text-primary`, `border-border`). Raw hex values belong exclusively in `index.css`.
2. **The Four Palettes Rule:** Four distinct user-selectable palettes are supported via `data-palette`:
   - `espresso` (Default warm paper)
   - `light` (Crisp clean day)
   - `sage` (Soft botanical earth)
   - `dark` (Deep espresso & card-brown night)
     Every screen and component must look sharp and maintain accessible contrast in all four palettes. The Tailwind `dark:` variant targets the dark palette.
3. **The Tan Rule:** Tan (`#A98467`) is an accent token (the logo dot, timetable "now" line, urgent badge). It must never fill large background areas and must never carry small body text.

---

## 12. Typography & Hierarchy

### Font Families

- **Display Serif:** `Fraunces Variable` (fallback: `Georgia, serif`) — used for page titles, modal headings, and card titles.
- **Body & Operable Sans:** `Source Sans 3 Variable` (fallback: `system-ui, sans-serif`) — used for body text, tables, buttons, inputs, labels, and metadata.
- **Arabic Display:** `Noto Naskh Arabic` — used for brand logo and localized typography.

### Type Hierarchy

| Level                  | Font & Weight         | Size / Line-Height                       | Component Context                                  |
| :--------------------- | :-------------------- | :--------------------------------------- | :------------------------------------------------- |
| **Headline**           | Fraunces 600          | `1.875rem` (`text-3xl`) / `1.2`          | Top-level page titles (`PageHeader`, `h1`).        |
| **Title**              | Fraunces 600          | `1.25rem-1.5rem` (`text-xl-2xl`) / `1.4` | Card titles (`SectionCard`, `ListPanel`, dialogs). |
| **Body**               | Source Sans 3 400     | `1rem` (`text-base`) / `1.5`             | Paragraphs, descriptions, table cell text.         |
| **Label / Subheading** | Source Sans 3 600     | `0.875rem` (`text-sm`) / `1.43`          | Form labels, table headers, button labels.         |
| **Small / Metadata**   | Source Sans 3 500/600 | `0.75rem` (`text-xs`) / `1.4`            | Timestamps, status pills, table metadata.          |

### Named Typography Rules

1. **The Serif-For-Names Rule:** Fraunces is strictly for headings and titles. Form fields, buttons, navigation items, tables, and controls always use Source Sans 3.
2. **The Tabular Rule:** Any numeric column or aligned data (student IDs, hours, GPAs, dates, room numbers) must use `tabular-nums` to ensure vertical alignment.

---

## 13. Layout, Elevation & Shapes

### Layout Architecture

- **Desktop Sidebar:** Fixed `w-64` (extended) or `w-16` (minimized / auto) on `md` screens and wider, with page content beside it.
- **Mobile Navigation:** On screens smaller than `md`, the sidebar is replaced by a horizontal scrollable `<MobileNav>` bar beneath `<AppHeader>`.
- **Vertical Rhythm:** Page layouts are structured as vertical stacks with consistent gaps (`gap-5` to `gap-6`):
  1. `PageHeader` (Title, description, page-level actions)
  2. `SearchFilterBar` (Search input, filter toggles, search actions)
  3. Content Panels (`ListPanel`, `SectionCard`, or `DataTable`)
- **Wide Tables in Panels:** Data tables must not be squeezed onto narrow viewports. Tables are placed inside horizontally scrollable panel containers with explicit `min-w-[...]` definitions.
- **Auth Layout:** Authentication screens (`LoginPage`, `ForgotPasswordPage`) use a focused two-column split (`AuthPageLayout`) featuring the animated timetable brand panel beside the form card.

### Elevation & Flat Depth

- **Depth from Surface Tones:** Contrast is created by tone differences (e.g., `bg-card` over `bg-background`) and 1px borders (`border-border`), not heavy drop shadows.
- **Floating Elements:** Soft shadows (`shadow-xl`) and border rings are permitted only for elements that float above the page: dropdown menus, popovers, and dialog modals.
- **Modals & Dialogs:** Centered card with a 16px radius, thin border, and 40% espresso backdrop overlay. No glassmorphism.

### Radius Scale

- `rounded-control` (`6px`): Buttons, form inputs, segmented tabs.
- `rounded-container` (`8px`): Popovers, floating dropdown menus, inline alerts.
- `rounded-large` (`12px`): Dialog modals, preview windows, schedule blocks.
- `rounded-2xl` (`16px`): Cards, panels (`ListPanel`), and auth cards.
- `rounded-full` (`9999px`): Status pills, avatar badges, circular action buttons.

---

## 14. Key UI Patterns & Component Guidelines

### Buttons

- **Primary Button:** Espresso background with cream text (`bg-primary text-primary-foreground hover:bg-primary/90`). Exactly one primary action per view.
- **Outline Button:** Border with transparent/card background (`variant="outline"`), used for secondary or auxiliary actions.
- **Destructive Button:** Red prominent button (`bg-failed text-failed-foreground hover:bg-failed/90`). In the profile, the Logout button is prominent red with a confirmation popover.
- **Height & Padding:** Standard height is 36px (`h-9 px-4 text-sm`), large action height is 44px (`h-11 px-6 text-base`).

### Notifications System Standards

1. **Unread Indicator Bar:**
   - Unread notifications are marked by a vertical accent bar on the left edge (`border-l-4 border-l-primary`), matching the visual accent bar used for advising students in the student list (`DataTable`).
   - Read notifications transition smoothly to `border-l-transparent` with identical left padding (`pl-4` / `pl-2.5`) to prevent layout shifts.
2. **Importance Indicators:**
   - Notification badges and category tag pills are removed in favor of clean titles and universal importance indicators:
     - **High Importance:** Red warning sign (`AlertTriangle` / `TriangleAlert` in `text-destructive dark:text-red-400`).
     - **Medium Importance:** Yellow warning sign (`AlertTriangle` in `text-amber-500 dark:text-amber-400`).
     - **Low Importance:** No warning icon.
3. **Unread-First Sorting:** Notifications are always sorted so that unread notifications appear above read notifications, regardless of date or priority.
4. **Popups Preference Control:**
   - The "Popups" option in Profile Preferences provides a master switch. When disabled, all popup toasts (including warning alerts and offline notifications) are completely silenced across the app.
5. **Pre-Authentication Silence:**
   - No user-specific or account-specific notifications are displayed before sign-in. Only system-level outage or maintenance notices may appear to unauthenticated users.

### Feedback: Toasts vs. Inline Alerts

- **Toasts (`sonner`):** Every mutation result, successful action, and network request error triggers a toast notification.
- **Inline Alerts (`<Alert>`):** Used for persistent informational notices, blocking reminders, and static form guidance. When popups are disabled via user preferences, alert messages render inline rather than popping up.

### Motion & Animations

- **Standard Speeds:**
  - Fast feedback: `150ms` (`--motion-fast`)
  - State changes & collapses: `250ms` (`--motion-medium`)
  - Page entrances & arrivals: `350ms-400ms` (`--motion-slow`)
- **Page Entrance:** Content areas enter with a gentle fade-in and subtle slide (`motion-safe:animate-page-in`).
- **Table Rows:** Rows enter with a 30ms stagger capped at the first eight items (`motion-safe:animate-row-in`).
- **Reduced Motion:** All decorative animations must be wrapped in `motion-safe:`. When `prefers-reduced-motion: reduce` is active, animations immediately switch to simple instant cuts or static displays.

### The Jeem Diamond Motif

The Jadwal jeem diamond (`DiamondMark`) serves as the recurring brand icon:

- Featured as the dot above the logo.
- Featured on empty states and the initial page loader (`jadwal-loader.js`).
- Styled in tan on light palettes and sage on dark palettes.

---

## 15. The Golden Do's & Don'ts

### Do

- **Do** use semantic tokens (`bg-card`, `text-primary`, `border-border`) and verify interfaces across all four palettes.
- **Do** keep surfaces flat: tone contrast and a 1px warm border, per The Paper Rule.
- **Do** reserve Fraunces for titles and headings; use Source Sans 3 for everything interactive and operable.
- **Do** lead with the weekly timetable when a screen has room to showcase schedule data.
- **Do** wrap motion in `motion-safe:` to respect user accessibility preferences.
- **Do** reuse shared primitives from `src/components/` before creating new ones.
- **Do** keep files under ~300 lines and component bodies under ~50 lines.

### Don't

- **Don't** use gradients, glassmorphism, background blurs, or heavy floating drop shadows ("Paper, not glass").
- **Don't** hard-code hex color values or arbitrary pixel sizes in component files.
- **Don't** place small body text over Tan (`#A98467`).
- **Don't** recolor the Jadwal logo wordmark; only the diamond dot adapts (tan on light, sage on dark).
- **Don't** define components inside other components.
- **Don't** show action confirmation banners inline when they should be toasts.

---

## 16. Reference Sources

- [React 19 Documentation & Rules of Hooks](https://react.dev/reference/rules/rules-of-hooks)
- [You Might Not Need an Effect (React.dev)](https://react.dev/learn/you-might-not-need-an-effect)
- [Components and Hooks Must Be Pure](https://react.dev/reference/rules/components-and-hooks-must-be-pure)
- [Tailwind CSS Design Tokens & Semantic Variables](https://tailwindcss.com/)
- [Jadwal Brand Guide (`frontend/docs/Jadwal-Brand-Guide.pdf`)](./Jadwal-Brand-Guide.pdf)
