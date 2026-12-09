import * as React from "react";
import { io, type Socket } from "socket.io-client";

import { useAuth } from "@/hooks/useAuth";

/**
 * The signed-in user's live connection (messages and video calls), or null until they are signed
 * in. It signs in with the same token as the API and closes when the component unmounts.
 */
export function useChatSocket(): Socket | null {
  const { token } = useAuth();
  const socket = React.useMemo(
    () => (token ? io({ auth: { token }, autoConnect: false }) : null),
    [token],
  );

  React.useEffect(() => {
    socket?.connect();
    return () => {
      socket?.disconnect();
    };
  }, [socket]);

  return socket;
}
