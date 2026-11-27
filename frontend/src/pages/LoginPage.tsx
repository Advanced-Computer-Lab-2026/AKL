import * as React from "react";

import { AuthPageLayout } from "@/components/AuthPageLayout";
import {
  KhanaMascot,
  LoginForm,
  type KhanaInstance,
} from "@/features/auth";

const SUCCESS_CELEBRATION_MS = 750;

export function LoginPage() {
  const emailRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const toggleRef = React.useRef<HTMLButtonElement>(null);
  const khanaRef = React.useRef<KhanaInstance | null>(null);
  const celebrationTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
      }
    };
  }, []);

  const handleSuccess = () =>
    new Promise<void>((resolve) => {
      khanaRef.current?.success();
      celebrationTimerRef.current = window.setTimeout(() => {
        celebrationTimerRef.current = null;
        resolve();
      }, SUCCESS_CELEBRATION_MS);
    });

  const handleWrong = () => {
    khanaRef.current?.wrong();
  };

  return (
    <AuthPageLayout
      title="Sign in"
      description="Use your GUC email and password."
      bottomSlot={
        <KhanaMascot
          emailRef={emailRef}
          passwordRef={passwordRef}
          toggleRef={toggleRef}
          instanceRef={khanaRef}
        />
      }
    >
      <LoginForm
        emailRef={emailRef}
        passwordRef={passwordRef}
        toggleRef={toggleRef}
        onSuccess={handleSuccess}
        onWrong={handleWrong}
      />
    </AuthPageLayout>
  );
}
