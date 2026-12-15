import { ApolloClient, ApolloLink, HttpLink, InMemoryCache, fromPromise } from "@apollo/client";
import { setContext } from "@apollo/client/link/context";
import { onError } from "@apollo/client/link/error";
import { clearAccessToken, getAccessToken, setAccessToken } from "./auth-session";
import { publicEnv } from "./env";
import { apiFetch } from "./rest-client";

export interface RefreshResponse {
  accessToken: string;
}

let refreshInFlight: Promise<string | null> | null = null;

/**
 * Single-flight refresh helper ensuring concurrent 401/UNAUTHENTICATED operations
 * trigger at most one `POST /api/v1/auth/refresh` request.
 */
export async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = apiFetch<RefreshResponse>("/api/v1/auth/refresh", {
      method: "POST",
    })
      .then((res) => {
        setAccessToken(res.accessToken);
        return res.accessToken;
      })
      .catch(() => {
        clearAccessToken();
        return null;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export function createApolloClient(options?: {
  onTokenRefreshed?: (token: string | null) => void;
}) {
  const httpLink = new HttpLink({
    uri: `${publicEnv.NEXT_PUBLIC_API_URL}/graphql`,
    credentials: "include",
  });

  const authLink = setContext((_operation, prevContext) => {
    const token = getAccessToken();
    const existingHeaders = (prevContext["headers"] as Record<string, string> | undefined) ?? {};
    return {
      headers: {
        ...existingHeaders,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    };
  });

  const errorLink = onError(({ graphQLErrors, networkError, operation, forward }) => {
    const hasUnauthenticated =
      graphQLErrors?.some((err) => err.extensions?.["code"] === "UNAUTHENTICATED") ?? false;
    const isUnauthorizedNetwork =
      networkError !== undefined &&
      networkError !== null &&
      "statusCode" in networkError &&
      (networkError as { statusCode?: number }).statusCode === 401;

    if (!hasUnauthenticated && !isUnauthorizedNetwork) {
      return undefined;
    }

    return fromPromise(
      refreshAccessTokenSingleFlight().then((newToken) => {
        options?.onTokenRefreshed?.(newToken);
        return newToken;
      }),
    ).flatMap((newToken) => {
      if (!newToken) {
        return forward(operation);
      }

      const oldHeaders =
        (operation.getContext()["headers"] as Record<string, string> | undefined) ?? {};
      operation.setContext({
        headers: {
          ...oldHeaders,
          Authorization: `Bearer ${newToken}`,
        },
      });
      return forward(operation);
    });
  });

  return new ApolloClient({
    link: ApolloLink.from([errorLink, authLink, httpLink]),
    cache: new InMemoryCache(),
    defaultOptions: {
      watchQuery: {
        fetchPolicy: "cache-and-network",
      },
    },
  });
}
