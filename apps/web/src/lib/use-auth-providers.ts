"use client";

import { useEffect, useState } from "react";
import { publicEnv } from "./env";

export interface AuthProvidersState {
  googleEnabled: boolean;
  loading: boolean;
}

let cachedGoogleEnabled: boolean | null = null;
let inflightPromise: Promise<boolean> | null = null;

async function fetchGoogleEnabled(): Promise<boolean> {
  if (cachedGoogleEnabled !== null) {
    return cachedGoogleEnabled;
  }
  if (!inflightPromise) {
    inflightPromise = fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/auth/providers`, {
      method: "GET",
      credentials: "include",
      headers: {
        "X-BizPilot-Client": "web",
      },
    })
      .then(async (res) => {
        if (!res.ok) {
          return false;
        }
        const data = (await res.json()) as { googleEnabled?: unknown };
        const enabled = data.googleEnabled === true;
        cachedGoogleEnabled = enabled;
        return enabled;
      })
      .catch(() => false)
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

/**
 * Lightweight, deduplicated lookup for configured authentication providers.
 * Always initializes as disabled during SSR/first render to avoid hydration mismatch.
 */
export function useAuthProviders(): AuthProvidersState {
  const [state, setState] = useState<AuthProvidersState>({
    googleEnabled: false,
    loading: true,
  });

  useEffect(() => {
    let active = true;
    void fetchGoogleEnabled().then((googleEnabled) => {
      if (active) {
        setState({ googleEnabled, loading: false });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return state;
}
