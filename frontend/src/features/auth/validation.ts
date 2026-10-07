export interface LoginFormValues {
  email: string;
  password: string;
}

export type LoginField = keyof LoginFormValues;
export type LoginFormErrors = Partial<Record<LoginField, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_DOMAINS = ["guc.edu.eg", "student.guc.edu.eg"];
const MAX_PASSWORD_LENGTH = 128;

/** Same rule as the server: the exact domain after the last "@". */
function getEmailDomain(email: string) {
  const normalized = email.trim().toLowerCase();
  return normalized.slice(normalized.lastIndexOf("@") + 1);
}

/**
 * Client-side checks only. The client can't know the account's role, so it
 * only checks that the domain is one of the two GUC domains.
 */
export function validateLoginForm({
  email,
  password,
}: LoginFormValues): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    errors.email = "Enter your email address.";
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = "Enter a valid email address, like name@guc.edu.eg.";
  } else if (!ALLOWED_DOMAINS.includes(getEmailDomain(trimmedEmail))) {
    errors.email =
      "Use your GUC email: @guc.edu.eg for staff or @student.guc.edu.eg for students.";
  }

  if (!password) {
    errors.password = "Enter your password.";
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`;
  }

  return errors;
}
