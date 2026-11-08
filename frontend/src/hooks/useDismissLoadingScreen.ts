import * as React from "react";

import { useAuth } from "@/hooks/useAuth";

declare global {
  interface Window {
    /** The first-load screen, from public/jadwal-loader.js. */
    JadwalLoader?: { finish: () => Promise<void> };
  }
}

/** Dismisses the first-load screen once the saved login has been checked. */
export function useDismissLoadingScreen() {
  const { status } = useAuth();

  React.useEffect(() => {
    if (status === "ready") void window.JadwalLoader?.finish();
  }, [status]);
}
