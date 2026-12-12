import * as React from "react";
import { createPortal } from "react-dom";

import { mountKhana, type KhanaInstance } from "@/lib/khana";

interface NottaPerchProps {
  mascotRef: React.RefObject<KhanaInstance | null>;
}

/**
 * No'ta standing on the dock box's top border, outside what clips the box, so he can
 * watch and react to whatever is happening inside.
 */
export function NottaPerch({ mascotRef }: NottaPerchProps) {
  const boxRef = React.useRef<HTMLDivElement>(null);
  const [host, setHost] = React.useState<HTMLElement | null>(null);
  const [up, setUp] = React.useState(false);
  const findHost = React.useCallback((el: HTMLElement | null) => {
    if (el) setHost(el.closest("aside"));
  }, []);

  React.useEffect(() => {
    const container = boxRef.current;
    if (!host || !container) return undefined;
    const instance = mountKhana(container, { followPointer: true, liftOnWrong: false });
    mascotRef.current = instance;
    const pop = window.setTimeout(() => setUp(true), 60);
    return () => {
      window.clearTimeout(pop);
      mascotRef.current = null;
      instance.destroy();
    };
  }, [host, mascotRef]);

  return (
    <>
      <span ref={findHost} hidden />
      {host &&
        createPortal(
          <div
            aria-hidden="true"
            data-up={up}
            className="pointer-events-auto absolute start-1/2 bottom-full -mb-px size-36 origin-bottom -translate-x-1/2 scale-75 opacity-0 transition-[opacity,transform] duration-700 ease-out select-none data-[up=true]:scale-100 data-[up=true]:opacity-100 motion-reduce:scale-100 motion-reduce:opacity-100 motion-reduce:transition-none max-sm:size-28"
          >
            <div ref={boxRef} className="size-full" />
          </div>,
          host,
        )}
    </>
  );
}
