import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

import { buttonVariants } from "@/components/ui/button";
import { AuthPageLayout } from "@/components/AuthPageLayout";

export function ForgotPasswordPage() {
  return (
    <AuthPageLayout
      title="Reset your password"
      description="Password reset with an email code is coming soon."
    >
      <p className="mb-6 text-sm">
        Until then, contact your coordinator if you can't sign in.
      </p>
      <Link
        to="/"
        className={buttonVariants({ variant: "outline", size: "lg" })}
      >
        <ArrowLeft />
        Back to sign in
      </Link>
    </AuthPageLayout>
  );
}
