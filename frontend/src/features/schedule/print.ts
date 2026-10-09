/**
 * Opens the browser's print dialog. The print styles in index.css hide the
 * sidebar, header and buttons. The page is printed in the default (light)
 * palette whichever palette is selected, then the choice is restored.
 */
export function printSchedule() {
  const root = document.documentElement;
  const previous = root.dataset.palette;
  const needsSwitch = previous !== undefined && previous !== "espresso";

  if (needsSwitch) root.dataset.palette = "espresso";

  const restore = () => {
    window.removeEventListener("afterprint", restore);
    if (needsSwitch && previous !== undefined) root.dataset.palette = previous;
  };
  window.addEventListener("afterprint", restore);

  window.print();
}
