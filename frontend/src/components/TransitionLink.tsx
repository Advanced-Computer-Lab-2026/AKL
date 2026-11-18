import { Link, type LinkProps, useNavigate } from "react-router";

import { startRouteTransition } from "@/lib/viewTransition";

interface TransitionLinkProps extends LinkProps {
  /**
   * Makes the element marked `data-transition-source={sourceId}` glide into
   * the next page's title. Without it the page only cross-fades.
   */
  sourceId?: string;
}

const isPlainClick = (event: React.MouseEvent) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

/** The source that is on screen: a DataTable renders each row twice, as a table row and a phone card. */
function findSource(sourceId: string) {
  const matches = document.querySelectorAll<HTMLElement>(
    `[data-transition-source="${CSS.escape(sourceId)}"]`,
  );
  return [...matches].find((element) => element.offsetParent !== null) ?? null;
}

/** A Link whose navigation runs as a view transition. Modified clicks (new tab, etc.) behave as usual. */
export function TransitionLink({
  sourceId,
  onClick,
  to,
  state,
  replace,
  target,
  ...linkProps
}: TransitionLinkProps) {
  const navigate = useNavigate();

  return (
    <Link
      to={to}
      state={state}
      replace={replace}
      target={target}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || !isPlainClick(event) || target) return;
        event.preventDefault();
        startRouteTransition(
          () => navigate(to, { state, replace }),
          sourceId ? findSource(sourceId) : null,
        );
      }}
      {...linkProps}
    />
  );
}
