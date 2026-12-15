"use client";

import { ApolloProvider as BaseApolloProvider } from "@apollo/client";
import { useMemo, type ReactNode } from "react";
import { createApolloClient } from "../lib/apollo-client";
import { updateSocketAuthToken } from "../lib/socket-client";

export function ApolloProvider({ children }: { children: ReactNode }) {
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

  return <BaseApolloProvider client={client}>{children}</BaseApolloProvider>;
}
