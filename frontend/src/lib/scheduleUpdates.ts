import { useEffect, useRef } from "react";

const EVENT = "schedule-updated";
export const publishScheduleUpdate = () =>
  window.dispatchEvent(new Event(EVENT));

export function useScheduleUpdates(refresh: () => void) {
  const callback = useRef(refresh);
  useEffect(() => {
    callback.current = refresh;
  });
  useEffect(() => {
    const handle = () => callback.current();
    window.addEventListener(EVENT, handle);
    return () => window.removeEventListener(EVENT, handle);
  }, []);
}

/** Authenticated SSE over fetch: tokens never appear in URLs or browser history. */
export function connectScheduleUpdates(token: string) {
  const controller = new AbortController();
  let retry: ReturnType<typeof setTimeout> | undefined;
  async function connect() {
    try {
      const response = await fetch("/api/schedules/me/updates", {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "text/event-stream",
        },
        cache: "no-store",
        signal: controller.signal,
      });
      if (response.status === 401 || response.status === 403) return;
      if (!response.ok || !response.body) throw new Error("Stream unavailable");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!controller.signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let boundary;
        while ((boundary = buffer.indexOf("\n\n")) !== -1) {
          const event = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          if (event.includes("event: schedule-updated"))
            publishScheduleUpdate();
        }
      }
    } catch {
      /* Reconnect; the initial event reloads anything missed offline. */
    }
    if (!controller.signal.aborted)
      retry = setTimeout(() => void connect(), 1000);
  }
  void connect();
  return () => {
    controller.abort();
    clearTimeout(retry);
  };
}
