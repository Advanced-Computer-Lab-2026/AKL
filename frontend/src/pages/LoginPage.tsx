import { LoginForm } from "@/features/auth";
import { AuthPageLayout } from "@/components/AuthPageLayout";

export function LoginPage() {
  return (
    <AuthPageLayout
      title="Sign in"
      description="Use your GUC email and password."
    >
      <LoginForm />
    </AuthPageLayout>
  );
}
