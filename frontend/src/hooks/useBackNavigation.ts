import * as React from "react";
import { useLocation, useNavigate } from "react-router";

/**
 * Navigates back to the previous in-app screen when the current page was opened
 * from within the app, or falls back to `fallbackHref` when opened directly.
 */
export function useBackNavigation(fallbackHref: string) {
  const navigate = useNavigate();
  const location = useLocation();
  const [cameFromApp] = React.useState(() => location.key !== "default");

  return React.useCallback(() => {
    if (cameFromApp) {
      void navigate(-1);
    } else {
      void navigate(fallbackHref, { replace: true });
    }
  }, [cameFromApp, fallbackHref, navigate]);
}
