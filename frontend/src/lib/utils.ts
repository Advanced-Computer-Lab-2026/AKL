export { cn } from "cn";

/**
 * On screens where a list and its preview are stacked (below Tailwind's xl),
 * brings the preview into view after a row is picked.
 */
export function revealStackedPreview(id: string) {
  if (window.matchMedia("(min-width: 80rem)").matches) return;
  requestAnimationFrame(() =>
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    }),
  );
}
