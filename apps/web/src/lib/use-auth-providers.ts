"use client";

import { useCallback, useEffect, useState } from "react";
import { publicEnv } from "./env";

export type AuthProvidersStatus = "loading" | "ready" | "error";

export interface AuthProvidersSnapshot {
  status: AuthProvidersStatus;
  googleEnabled: boolean;
}

export interface AuthProvidersState extends AuthProvidersSnapshot {
  loading: boolean;
  retry: () => void;
}

export interface FetchAuthProvidersOptions {
  url?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  retryDelaysMs?: readonly number[];
  sleepImpl?: (ms: number) => Promise<void>;
}

const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_RETRY_DELAYS_MS: readonly number[] = [1_200, 3_000];
const ENABLED_CACHE_TTL_MS = 5 * 60 * 1_000;
const DISABLED_CACHE_TTL_MS = 30 * 1_000;

const INITIAL_LOADING_SNAPSHOT: AuthProvidersSnapshot = {
  status: "loading",
  googleEnabled: false,
};

interface CachedEntry {
  snapshot: AuthProvidersSnapshot;
  expiresAt: number;
}

let cachedEntry: CachedEntry | null = null;
let inflightPromise: Promise<AuthProvidersSnapshot> | null = null;
const listeners = new Set<(snapshot: AuthProvidersSnapshot) => void>();

function isTransientStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function notifyListeners(snapshot: AuthProvidersSnapshot): void {
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function resetAuthProvidersCache(): void {
  cachedEntry = null;
  inflightPromise = null;
}

export async function fetchAuthProvidersSnapshot(
  options: FetchAuthProvidersOptions = {},
): Promise<AuthProvidersSnapshot> {
  const url = options.url ?? `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/auth/providers`;
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retryDelaysMs = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const sleepImpl = options.sleepImpl ?? defaultSleep;

  const maxAttempts = retryDelaysMs.length + 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetchImpl(url, {
        method: "GET",
        credentials: "include",
        headers: {
          "X-BizPilot-Client": "web",
        },
        signal: controller.signal,
      });

      if (response.status === 404) {
        return { status: "ready", googleEnabled: false };
      }

      if (!response.ok) {
        if (isTransientStatus(response.status) && attempt < retryDelaysMs.length) {
          await sleepImpl(retryDelaysMs[attempt]!);
          continue;
        }
        return { status: "error", googleEnabled: false };
      }

      const payload: unknown = await response.json();
      if (
        payload !== null &&
        typeof payload === "object" &&
        "googleEnabled" in payload &&
        typeof (payload as { googleEnabled: unknown }).googleEnabled === "boolean"
      ) {
        return {
          status: "ready",
          googleEnabled: (payload as { googleEnabled: boolean }).googleEnabled,
        };
      }

      if (attempt < retryDelaysMs.length) {
        await sleepImpl(retryDelaysMs[attempt]!);
        continue;
      }
      return { status: "error", googleEnabled: false };
    } catch {
      if (attempt < retryDelaysMs.length) {
        await sleepImpl(retryDelaysMs[attempt]!);
        continue;
      }
      return { status: "error", googleEnabled: false };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return { status: "error", googleEnabled: false };
}

function getFreshCachedSnapshot(): AuthProvidersSnapshot | null {
  if (!cachedEntry) {
    return null;
  }
  if (Date.now() >= cachedEntry.expiresAt) {
    cachedEntry = null;
    return null;
  }
  return cachedEntry.snapshot;
}

function loadAuthProviders(forceRefresh = false): Promise<AuthProvidersSnapshot> {
  if (!forceRefresh) {
    const fresh = getFreshCachedSnapshot();
    if (fresh) {
      return Promise.resolve(fresh);
    }
  } else {
    cachedEntry = null;
  }

  if (!inflightPromise) {
    inflightPromise = fetchAuthProvidersSnapshot()
      .then((snapshot) => {
        if (snapshot.status === "ready") {
          const ttl = snapshot.googleEnabled ? ENABLED_CACHE_TTL_MS : DISABLED_CACHE_TTL_MS;
          cachedEntry = {
            snapshot,
            expiresAt: Date.now() + ttl,
          };
        } else {
          cachedEntry = null;
        }
        notifyListeners(snapshot);
        return snapshot;
      })
      .finally(() => {
        inflightPromise = null;
      });
  }

  return inflightPromise;
}

/**
 * Deduplicated, cold-start-resilient discovery for configured authentication providers.
 * Initializes as "loading" during SSR and initial client render to avoid hydration mismatches.
 * Never permanently caches transient failures or disabled states across an SPA session.
 */
export function useAuthProviders(): AuthProvidersState {
  const [snapshot, setSnapshot] = useState<AuthProvidersSnapshot>(INITIAL_LOADING_SNAPSHOT);

  const retry = useCallback(() => {
    setSnapshot(INITIAL_LOADING_SNAPSHOT);
    notifyListeners(INITIAL_LOADING_SNAPSHOT);
    void loadAuthProviders(true);
  }, []);

  useEffect(() => {
    let active = true;
    const handleUpdate = (next: AuthProvidersSnapshot) => {
      if (active) {
        setSnapshot(next);
      }
    };

    listeners.add(handleUpdate);

    const fresh = getFreshCachedSnapshot();
    if (fresh) {
      setSnapshot(fresh);
    } else {
      void loadAuthProviders(false).then((resolved) => {
        if (active) {
          setSnapshot(resolved);
        }
      });
    }

    return () => {
      active = false;
      listeners.delete(handleUpdate);
    };
  }, []);

  useEffect(() => {
    if (snapshot.status !== "error") {
      return;
    }

    const handleRecover = () => {
      if (document.visibilityState === "visible") {
        void loadAuthProviders(true);
      }
    };

    window.addEventListener("online", handleRecover);
    document.addEventListener("visibilitychange", handleRecover);
    return () => {
      window.removeEventListener("online", handleRecover);
      document.removeEventListener("visibilitychange", handleRecover);
    };
  }, [snapshot.status]);

  return {
    status: snapshot.status,
    googleEnabled: snapshot.googleEnabled,
    loading: snapshot.status === "loading",
    retry,
  };
}
