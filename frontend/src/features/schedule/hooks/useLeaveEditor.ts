import * as React from "react";
import { useLocation, useNavigate } from "react-router";

/**
 * Leaves an editor opened from another page (Back, Cancel, after Save).
 * Opened from within the app, it goes back in history instead of pushing
 * `doneHref` again: pushing would leave the editor behind the page, so that
 * page's own history-based "Back to students" would reopen the editor. Opened
 * directly (no earlier page), it replaces the editor with `doneHref`.
 */
export function useLeaveEditor(doneHref: string) {
  const navigate = useNavigate();
  const location = useLocation();
  // Decided once, when the editor opens.
  const [cameFromApp] = React.useState(() => location.key !== "default");
  return () => {
    if (cameFromApp) void navigate(-1);
    else void navigate(doneHref, { replace: true });
  };
}
