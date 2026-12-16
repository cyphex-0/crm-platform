"use client";

import { ApolloProvider as BaseApolloProvider } from "@apollo/client";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { createApolloClient } from "../lib/apollo-client";
import { updateSocketAuthToken } from "../lib/socket-client";
import { useAuth } from "./auth-provider";

export function ApolloProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  const prevUserIdRef = useRef<string | null>(null);

  const client = useMemo(
    () =>
      createApolloClient({
        onTokenRefreshed: (newToken) => {
          if (newToken) {
            updateSocketAuthToken(newToken);
          }
        },
      }),
    [],
  );

  useEffect(() => {
    const currentUserId = user?.id ?? null;
    if (status === "unauthenticated" && prevUserIdRef.current !== null) {
      void client.clearStore();
    } else if (
      currentUserId !== null &&
      prevUserIdRef.current !== null &&
      currentUserId !== prevUserIdRef.current
    ) {
      void client.clearStore();
    }
    prevUserIdRef.current = currentUserId;
  }, [client, status, user?.id]);

  return <BaseApolloProvider client={client}>{children}</BaseApolloProvider>;
}
