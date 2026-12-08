import * as React from "react";

import { mountKhana, type KhanaInstance } from "@/lib/khana";
import { cn } from "@/lib/utils";

interface NottaMascotProps {
  instanceRef: React.RefObject<KhanaInstance | null>;
  /** The chat input: No'ta watches the caret while you type in it. */
  inputRef: React.RefObject<HTMLInputElement | null>;
  /** The box No'ta is drawn in; the dock flies it to and from the launcher. */
  boxRef: React.RefObject<HTMLDivElement | null>;
  className?: string;
}

/** After a keystroke, No'ta watches the caret this long before following the mouse again. */
const CARET_FOCUS_MS = 1200;

/** No'ta standing in the assistant panel; reacts to replies and head scratches. */
export function NottaMascot({
  instanceRef,
  inputRef,
  boxRef,
  className,
}: NottaMascotProps) {
  React.useEffect(() => {
    const container = boxRef.current;
    if (!container) return undefined;

    const instance = mountKhana(container, {
      followPointer: true,
      caretFocusMs: CARET_FOCUS_MS,
      liftOnWrong: false,
    });
    instanceRef.current = instance;
    if (inputRef.current) instance.bindLogin({ email: inputRef.current });
    // He is created by the first opening, and arrives humming like every opening.
    instance.hum();

    return () => {
      instanceRef.current = null;
      instance.destroy();
    };
  }, [instanceRef, inputRef, boxRef]);

  return <div ref={boxRef} className={cn("select-none", className)} />;
}
