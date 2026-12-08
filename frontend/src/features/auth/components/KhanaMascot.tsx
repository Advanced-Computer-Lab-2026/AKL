import * as React from "react";

import { cn } from "@/lib/utils";

import { mountKhana, type KhanaInstance } from "@/lib/khana";

interface KhanaMascotProps {
  emailRef?: React.RefObject<HTMLInputElement | null>;
  passwordRef?: React.RefObject<HTMLInputElement | null>;
  toggleRef?: React.RefObject<HTMLButtonElement | null>;
  instanceRef?: React.RefObject<KhanaInstance | null>;
  className?: string;
}

/**
 * Interactive Khana mascot anchored on the bottom edge below the login form.
 * Tracks pointer/caret movement, peeks on show-password, reacts to login
 * outcomes, and responds to head scratches.
 */
export function KhanaMascot({
  emailRef,
  passwordRef,
  toggleRef,
  instanceRef,
  className,
}: KhanaMascotProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const instance = mountKhana(container);
    if (instanceRef) {
      instanceRef.current = instance;
    }

    if (emailRef?.current && passwordRef?.current) {
      instance.bindLogin({
        email: emailRef.current,
        password: passwordRef.current,
        toggle: toggleRef?.current ?? null,
      });
    }

    return () => {
      if (instanceRef) {
        instanceRef.current = null;
      }
      instance.destroy();
    };
  }, [emailRef, passwordRef, toggleRef, instanceRef]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "h-44 w-64 select-none sm:h-52 sm:w-72 lg:h-56 lg:w-80",
        className,
      )}
    />
  );
}
