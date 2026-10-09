import { Alert } from "@/components/Alert";
import { WalletView } from "@/features/wallet";
import { useAuth } from "@/hooks/useAuth";

export function WalletPage() {
  const { user } = useAuth();

  if (user?.studentProfile?.studentType !== "ADVISING") {
    return (
      <Alert variant="info" className="max-w-xl">
        The wallet is available to advising students.
      </Alert>
    );
  }

  return <WalletView />;
}
