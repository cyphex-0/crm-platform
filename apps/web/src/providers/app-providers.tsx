"use client";

import type { ReactNode } from "react";
import { ApolloProvider } from "./apollo-provider";
import { AuthProvider } from "./auth-provider";
import { SocketProvider } from "./socket-provider";
import { ToastProvider } from "./toast-provider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <ApolloProvider>
          <SocketProvider>{children}</SocketProvider>
        </ApolloProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
