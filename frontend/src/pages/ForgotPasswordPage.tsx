import * as React from "react";

import { Alert } from "@/components/Alert";
import { BackLink } from "@/components/BackLink";
import { AuthPageLayout } from "@/components/AuthPageLayout";
import { Spinner } from "@/components/Spinner";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/features/auth/components/PasswordField";
import { ApiError } from "@/lib/api";
import { forgotPasswordRequest, resetPasswordRequest } from "@/lib/auth-api";

type Step = "email" | "reset" | "done";

export function ForgotPasswordPage() {
  const [step, setStep] = React.useState<Step>("email");
  const [email, setEmail] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const run = async (action: () => Promise<unknown>, next: Step) => {
    setError(null);
    setBusy(true);
    try {
      await action();
      setStep(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (step === "email") {
      void run(() => forgotPasswordRequest(email.trim().toLowerCase()), "reset");
    } else {
      void run(
        () => resetPasswordRequest(email.trim().toLowerCase(), otp.trim(), newPassword),
        "done",
      );
    }
  };

  const backToSignIn = (
    <BackLink to="/">Back to sign in</BackLink>
  );

  if (step === "done") {
    return (
      <AuthPageLayout
        title="Password updated"
        description="You can now sign in."
        backHref="/"
        backLabel="Back to sign in"
      />
    );
  }

  return (
    <AuthPageLayout
      title="Reset your password"
      description={
        step === "email"
          ? "Enter your GUC email and we'll send you a one-time code."
          : "Enter the code we emailed you and choose a new password."
      }
      backHref={step === "email" ? "/" : undefined}
      onBack={
        step === "reset"
          ? () => {
              setError(null);
              setStep("email");
            }
          : undefined
      }
      backLabel={step === "email" ? "Back to sign in" : "Back to email"}
    >
      <form noValidate onSubmit={onSubmit} className="mb-6 flex flex-col gap-5">
        <div aria-live="assertive" aria-atomic="true">
          {error && <Alert>{error}</Alert>}
        </div>
        <TextField
          id="email"
          label="GUC email"
          type="email"
          inputMode="email"
          placeholder="name@student.guc.edu.eg"
          value={email}
          disabled={busy || step === "reset"}
          onChange={(e) => setEmail(e.target.value)}
        />
        {step === "reset" && (
          <>
            <TextField
              id="otp"
              label="One-time code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              disabled={busy}
              onChange={(e) => setOtp(e.target.value)}
            />
            <PasswordField
              id="new-password"
              label="New password"
              autoComplete="new-password"
              value={newPassword}
              disabled={busy}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </>
        )}
        <Button type="submit" size="lg" disabled={busy} className="h-11 text-base font-semibold">
          {busy && <Spinner />}
          {step === "email" ? "Send code" : "Reset password"}
        </Button>
      </form>
      {step === "reset" && backToSignIn}
    </AuthPageLayout>
  );
}
