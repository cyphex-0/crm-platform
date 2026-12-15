import { getAccessToken } from "./auth-session";
import { publicEnv } from "./env";

export class RestClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = "REQUEST_FAILED") {
    super(message);
    this.name = "RestClientError";
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<TResponse>(
  path: string,
  init: RequestInit = {},
): Promise<TResponse> {
  const headers = new Headers(init.headers);
  headers.set("X-BizPilot-Client", "web");

  const token = getAccessToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const targetUrl = path.startsWith("http") ? path : `${publicEnv.NEXT_PUBLIC_API_URL}${path}`;
  const response = await fetch(targetUrl, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    let code = "REQUEST_FAILED";
    try {
      const errBody = (await response.json()) as {
        error?: { message?: string; code?: string };
      };
      if (errBody.error?.message) {
        message = errBody.error.message;
      }
      if (errBody.error?.code) {
        code = errBody.error.code;
      }
    } catch {
      // Non-JSON error body
    }
    throw new RestClientError(message, response.status, code);
  }

  if (response.status === 204) {
    return undefined as TResponse;
  }

  return (await response.json()) as TResponse;
}
