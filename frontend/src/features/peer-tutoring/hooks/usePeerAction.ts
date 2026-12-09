import * as React from "react";
import { toast } from "sonner";

import { useAuth } from "@/hooks/useAuth";

/**
 * Runs one peer tutoring action with the signed-in token: a busy flag while it
 * runs, a toast with the result, and `onDone` with what the server returned.
 */
export function usePeerAction() {
  const { token } = useAuth();
  const [isBusy, setIsBusy] = React.useState(false);

  const run = async <T,>(
    action: (token: string) => Promise<T>,
    success: string,
    onDone?: (result: T) => void,
  ) => {
    if (!token) return false;
    setIsBusy(true);
    try {
      const result = await action(token);
      toast.success(success);
      onDone?.(result);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong.");
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  return { run, isBusy };
}
