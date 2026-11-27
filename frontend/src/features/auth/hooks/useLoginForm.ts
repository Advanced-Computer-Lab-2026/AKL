import * as React from "react";
import { useNavigate } from "react-router";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { ROLE_HOME } from "@/lib/auth-types";

import {
  validateLoginForm,
  type LoginField,
  type LoginFormErrors,
  type LoginFormValues,
} from "../validation";

const UNEXPECTED_ERROR = "Something went wrong. Please try again.";

export interface UseLoginFormCallbacks {
  onSuccess?: () => Promise<void> | void;
  onWrong?: () => void;
}

function toFieldErrors(error: ApiError): LoginFormErrors {
  return {
    email: error.fieldErrors?.email?.[0],
    password: error.fieldErrors?.password?.[0],
  };
}

/** Login form state, validation and submission. */
export function useLoginForm(callbacks: UseLoginFormCallbacks = {}) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = React.useState<LoginFormValues>({
    email: "",
    password: "",
  });
  const [fieldErrors, setFieldErrors] = React.useState<LoginFormErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const setValue = (field: LoginField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  };

  /** Returns the first invalid field so the form can focus it. */
  const submit = async (): Promise<LoginField | null> => {
    const errors = validateLoginForm(values);
    setFieldErrors(errors);
    setFormError(null);

    const firstInvalid = (Object.keys(errors) as LoginField[])[0];
    if (firstInvalid) {
      callbacks.onWrong?.();
      return firstInvalid;
    }

    setIsSubmitting(true);
    try {
      const user = await login(
        values.email.trim(),
        values.password,
        callbacks.onSuccess,
      );
      navigate(ROLE_HOME[user.role], { replace: true });
      return null;
    } catch (error) {
      callbacks.onWrong?.();
      if (error instanceof ApiError) {
        setFormError(error.message);
        setFieldErrors(toFieldErrors(error));
      } else {
        setFormError(UNEXPECTED_ERROR);
      }
      setIsSubmitting(false);
      return null;
    }
  };

  return { values, setValue, fieldErrors, formError, isSubmitting, submit };
}
