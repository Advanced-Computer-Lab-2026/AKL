/**
 * Route changes as view transitions: the page cross-fades, and one element can
 * travel into the next page's title (see "View transitions" in index.css).
 * The router's own viewTransition option needs a data router, and this app
 * uses BrowserRouter, so the transition is started here.
 */

const TITLE_NAME = "page-title";
/** Longest wait for the next route to render before the transition goes ahead anyway. */
const MAX_WAIT_MS = 400;

let finish: (() => void) | null = null;

/** Lets the running transition continue; AppShell calls it once the new route is on the page. */
export function finishRouteTransition() {
  finish?.();
  finish = null;
}

/**
 * Runs `navigate` inside a view transition. `source` is what should glide into
 * the next page's title, e.g. the clicked row's name. Navigates plainly where
 * view transitions are unsupported or the user asked for reduced motion.
 */
export function startRouteTransition(
  navigate: () => void,
  source?: HTMLElement | null,
) {
  if (
    !("startViewTransition" in document) ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    navigate();
    return;
  }

  // Two elements can't share a transition name, so the source borrows the title's.
  const title = source
    ? document.querySelector<HTMLElement>("[data-page-title]")
    : null;
  if (title) title.style.viewTransitionName = "none";
  if (source) source.style.viewTransitionName = TITLE_NAME;
  const restore = () => {
    title?.style.removeProperty("view-transition-name");
    source?.style.removeProperty("view-transition-name");
  };

  const transition = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
        navigate();
        window.setTimeout(resolve, MAX_WAIT_MS);
      }),
  );
  transition.finished.then(restore, restore);
}
