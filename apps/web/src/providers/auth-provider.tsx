"use client";

import type { UserRole } from "@bizpilot/shared";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { clearAccessToken, setAccessToken, subscribeAccessToken } from "../lib/auth-session";
import { publicEnv } from "../lib/env";
import { apiFetch } from "../lib/rest-client";
import { disconnectSocket } from "../lib/socket-client";

export interface AuthenticatedUser {
  id: string;
  organizationId: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  user: AuthenticatedUser | null;
  status: AuthStatus;
  setAuthenticatedSession: (accessToken: string, user: AuthenticatedUser) => void;
  silentRefresh: () => Promise<string | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function hasSessionIndicatorCookie(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.cookie.split(";").some((entry) => entry.trim() === "bp_has_session=1");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  const silentRefresh = useCallback(async (): Promise<string | null> => {
    try {
      const response = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "X-BizPilot-Client": "web",
        },
      });

      if (!response.ok) {
        // 401/404 handled cleanly as unauthenticated (including pre-Phase-1 boot)
        clearAccessToken();
        setUser(null);
        setStatus("unauthenticated");
        return null;
      }

      const data = (await response.json()) as {
        accessToken?: string;
        user?: AuthenticatedUser;
      };
      if (!data.accessToken || !data.user) {
        clearAccessToken();
        setUser(null);
        setStatus("unauthenticated");
        return null;
      }

      setAccessToken(data.accessToken);
      setUser(data.user);
      setStatus("authenticated");
      return data.accessToken;
    } catch {
      clearAccessToken();
      setUser(null);
      setStatus("unauthenticated");
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeAccessToken((token) => {
      if (token === null) {
        setUser(null);
        setStatus("unauthenticated");
      }
    });

    if (!hasSessionIndicatorCookie()) {
      clearAccessToken();
      setUser(null);
      setStatus("unauthenticated");
      return unsubscribe;
    }
    void silentRefresh();
    return unsubscribe;
  }, [silentRefresh]);

  const setAuthenticatedSession = useCallback(
    (accessToken: string, authenticatedUser: AuthenticatedUser) => {
      setAccessToken(accessToken);
      setUser(authenticatedUser);
      setStatus("authenticated");
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/v1/auth/logout", { method: "POST" });
    } catch {
      // Clear local memory state even if logout endpoint is unavailable
    } finally {
      clearAccessToken();
      disconnectSocket();
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        setAuthenticatedSession,
        silentRefresh,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
