# React Conventions

Rules for all frontend code. Keep it short, follow it, and change it here if the team agrees on something different.

## 1. Structure

```
src/
  features/<feature-name>/
    components/   used only by this feature
    hooks/        used only by this feature
    api.ts        this feature's API calls
    index.ts      public exports (what other code may import)
  components/     shared, reusable UI (shadcn lives in components/ui)
  hooks/          shared hooks
  lib/            shared helpers (utils, api client)
  pages/          thin route screens that compose features
```

- Group by feature, not by file type.
- A feature must not import from another feature. If two features need it, move it to `components/`, `hooks/` or `lib/`.
- Import a feature only through its `index.ts`.

## 2. Components

- **One component, one job.** If you can't describe it in one sentence without "and", split it.
- **Build reusable components.** If the same UI appears twice, extract it. Put it in `components/` when more than one feature uses it, otherwise in the feature's `components/`.
- **Files stay under ~300 lines.** Past that, split into smaller components or hooks. Exceed it only when splitting would hurt readability (for example a large config or a generated file), and say why in a comment.
- **Functions stay small.** Aim for under ~50 lines per component body. Extract logic to hooks and helpers.
- One exported component per file, with the file named after it.
- Function components only, no classes. Prefer named exports over default exports.
- Prefer composition (`children`, slots) over piles of boolean props. Five or more props usually means it should be split.
- Don't define a component inside another component. It remounts on every render and loses its state.
- Use shadcn components from `components/ui` before building your own. Don't edit them casually. Wrap them instead.

## 3. Props and types

- Use TypeScript, and avoid `any`. Use `unknown` and narrow it.
- Type props with an `interface` or `type` named `<Component>Props`.
- Destructure props in the function signature.
- Don't copy props into state. Derive values during render.
- Pass only what the component needs, not whole objects.

## 4. Hooks

- Follow the [Rules of Hooks](https://react.dev/reference/rules/rules-of-hooks). Call them at the top level, never in loops, conditions or nested functions, and before any early return.
- Custom hooks start with `use` and have a specific name (`useFormValidation`, not `useValidation`).
- Put reusable or non-trivial logic (data fetching, subscriptions, form state) in a custom hook and keep the component for rendering.
- **Avoid unnecessary Effects.** If no external system is involved, you don't need one. Compute values during render, handle user actions in event handlers, and reset state with a `key`. See [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect).
- Every Effect must clean up after itself (listeners, timers, subscriptions) and list all its dependencies honestly. Never silence the lint rule.
- Don't reach for `useMemo`, `useCallback` or `memo` by default. Add them only after you measure a problem.

## 5. State

- Keep state as local as possible, and lift it only when siblings need it.
- Store the minimum state and derive the rest. Never duplicate data that can be computed.
- Never mutate state. Create new objects and arrays.
- Use Context for low-frequency, app-wide values (theme, current user), not for fast-changing state.
- Server data (fetch, cache, loading, error) belongs in a data-fetching layer or hook, not scattered `useState` and `useEffect` pairs.

## 6. Purity and rendering

- Components and hooks must be [pure](https://react.dev/reference/rules/components-and-hooks-must-be-pure): the same props and state always give the same output, with no side effects during render.
- Don't mutate props, state or variables declared outside the component.
- Lists need a stable, unique `key` (an id). Don't use the array index unless the list is static.
- Always render loading, empty and error states, not just the happy path.
- **Status updates and error messages are toasts.** Use `toast.success(...)` / `toast.error(...)` from `sonner` (styled in `components/ui/sonner.tsx`) for every action result and every failed request, including form submit errors. Don't add inline banners or `Alert` blocks for these. Keep inline text only for field-level validation next to the input, and for the empty or failed-to-load state of a page's main content, which should also fire a `toast.error`.

## 7. Naming

| Thing | Style | Example |
|---|---|---|
| Component, Context, type | PascalCase | `UserCard`, `AuthContext` |
| Component file | PascalCase | `UserCard.tsx` |
| shadcn files in `components/ui` | kebab-case (as generated) | `button.tsx` |
| Hook | `use` + camelCase | `useOnlineStatus` |
| Hook file | camelCase | `useOnlineStatus.ts` |
| Function, variable, API helper | camelCase | `formatDate`, `userApi` |
| Constant | UPPER_SNAKE_CASE | `MAX_FILE_SIZE` |
| Event handler prop / function | `on…` / `handle…` | `onSubmit`, `handleSubmit` |
| Boolean | `is`, `has`, `should` prefix | `isLoading` |

## 8. Styling

- Use Tailwind utility classes. Theme colors and fonts come from the CSS variables in `src/index.css`, so don't hard-code hex values in components.
- Merge conditional classes with `cn()` from `@/lib/utils`.
- Extract a component rather than repeating a long class string.

## 9. Accessibility

- Use semantic elements (`button`, `nav`, `main`, `label`) before `div` with handlers.
- Every input has a label. Every image has `alt`. Every icon-only button has an `aria-label`.
- Everything must work with the keyboard.

## 10. Code hygiene

- Imports use the `@/` alias for anything outside the current folder, and relative paths inside it.
- No dead code, unused imports or commented-out blocks. Git remembers them.
- No `console.log` in committed code.
- Don't hard-code API URLs. Go through the shared API helper and the `/api` proxy.
- Run `npm run lint`, `npm run typecheck` and `npm run format` before committing.

## Sources

- [Rules of Hooks](https://react.dev/reference/rules/rules-of-hooks)
- [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- [Components and Hooks must be pure](https://react.dev/reference/rules/components-and-hooks-must-be-pure)
- [Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
- [Building Reusable React Components in 2026](https://medium.com/@romko.kozak/building-reusable-react-components-in-2026-a461d30f8ce4)
- [React SPA structure and naming conventions](https://nyoka.io/blog/react-spa-structure-best-practices)
