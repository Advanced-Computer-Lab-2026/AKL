import * as React from "react";
import { useLocation } from "react-router";

import { fetchNotifications } from "@/features/notifications/api";
import { useAuth } from "@/hooks/useAuth";

export const NOTIFICATIONS_CHANGED = "notifications:changed";
const POLL_MS = 60_000;

/** Small count of unread notifications, pinned to the corner of the bell. Hidden at 0. */
export function UnreadBadge() {
  const { token } = useAuth();
  const { pathname } = useLocation();
  const [count, setCount] = React.useState(0);

  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const load = () =>
      fetchNotifications(token, 1, 1, true)
        .then(({ meta }) => !cancelled && setCount(meta.total))
        .catch(() => {}); // the bell still works without a count
    load();
    const timer = setInterval(load, POLL_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED, load);
    };
  }, [token, pathname]);

  if (count === 0) return null;
  return (
    <span
      aria-label={`${count} unread`}
      className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-semibold text-white"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
