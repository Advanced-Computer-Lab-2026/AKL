import * as React from "react";
import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";

import { useLoginForm } from "../hooks/useLoginForm";
import { PasswordField } from "./PasswordField";

interface LoginFormProps {
  emailRef?: React.RefObject<HTMLInputElement | null>;
  passwordRef?: React.RefObject<HTMLInputElement | null>;
  toggleRef?: React.RefObject<HTMLButtonElement | null>;
  onSuccess?: () => Promise<void> | void;
  onWrong?: () => void;
}

export function LoginForm({
  emailRef: externalEmailRef,
  passwordRef: externalPasswordRef,
  toggleRef,
  onSuccess,
  onWrong,
}: LoginFormProps = {}) {
  const { values, setValue, fieldErrors, formError, isSubmitting, submit } =
    useLoginForm({ onSuccess, onWrong });
  const internalEmailRef = React.useRef<HTMLInputElement>(null);
  const internalPasswordRef = React.useRef<HTMLInputElement>(null);
  const emailRef = externalEmailRef ?? internalEmailRef;
  const passwordRef = externalPasswordRef ?? internalPasswordRef;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const firstInvalid = await submit();
    if (firstInvalid === "email") emailRef.current?.focus();
    if (firstInvalid === "password") passwordRef.current?.focus();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div aria-live="assertive" aria-atomic="true">
        {formError && <Alert>{formError}</Alert>}
      </div>

      <TextField
        ref={emailRef}
        id="email"
        label="GUC email"
        type="email"
        autoComplete="username"
        inputMode="email"
        placeholder="name@student.guc.edu.eg"
        value={values.email}
        error={fieldErrors.email}
        disabled={isSubmitting}
        onChange={(event) => setValue("email", event.target.value)}
      />

      <div className="flex flex-col gap-2">
        <PasswordField
          ref={passwordRef}
          toggleRef={toggleRef}
          id="password"
          label="Password"
          autoComplete="current-password"
          value={values.password}
          error={fieldErrors.password}
          disabled={isSubmitting}
          onChange={(event) => setValue("password", event.target.value)}
        />
        <Link
          to="/forgot-password"
          className="self-end rounded-sm text-sm font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Forgot password?
        </Link>
      </div>

      <Button
        type="submit"
        size="lg"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="h-11 text-base font-semibold"
      >
        {isSubmitting && <Spinner />}
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
