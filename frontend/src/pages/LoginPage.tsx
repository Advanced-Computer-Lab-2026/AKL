import { LoginForm } from "@/features/auth";
import { AuthPageLayout } from "@/components/AuthPageLayout";
import LoginScene from "@/threejs/LoginScene";

export function LoginPage() {
  return (
    <AuthPageLayout
      title="Sign in"
      description="Use your GUC email and password."
      background={<LoginScene />}
    >
      <LoginForm />
    </AuthPageLayout>
  );
}
