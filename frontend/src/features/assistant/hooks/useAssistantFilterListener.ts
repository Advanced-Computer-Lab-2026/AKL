import * as React from "react";

import {
  ASSISTANT_APPLY_FILTERS_EVENT,
  type AssistantApplyFiltersDetail,
} from "../events";

/**
 * Subscribes a local-state filter page to No'ta's `filter_page` tool so it
 * applies search/filter changes or clears filters immediately.
 */
export function useAssistantFilterListener(
  expectedPathname: string,
  onApply: (detail: AssistantApplyFiltersDetail) => void,
): void {
  const onApplyRef = React.useRef(onApply);
  onApplyRef.current = onApply;

  React.useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<AssistantApplyFiltersDetail>;
      if (!custom.detail) return;
      if (custom.detail.pathname !== expectedPathname) return;
      onApplyRef.current(custom.detail);
    };

    window.addEventListener(ASSISTANT_APPLY_FILTERS_EVENT, handler);
    return () => {
      window.removeEventListener(ASSISTANT_APPLY_FILTERS_EVENT, handler);
    };
  }, [expectedPathname]);
}
