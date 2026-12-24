import { describe, expect, it, vi } from "vitest";
import { fetchAuthProvidersSnapshot } from "./use-auth-providers";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("fetchAuthProvidersSnapshot", () => {
  it("returns ready with googleEnabled: true when endpoint reports true", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ googleEnabled: true }));
    const sleepMock = vi.fn(async () => {});

    const result = await fetchAuthProvidersSnapshot({
      url: "/api/v1/auth/providers",
      fetchImpl: fetchMock,
      retryDelaysMs: [10, 20],
      sleepImpl: sleepMock,
    });

    expect(result).toEqual({ status: "ready", googleEnabled: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/providers",
      expect.objectContaining({
        method: "GET",
        credentials: "include",
        headers: { "X-BizPilot-Client": "web" },
      }),
    );
    expect(sleepMock).not.toHaveBeenCalled();
  });

  it("returns ready with googleEnabled: false when endpoint genuinely reports false", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ googleEnabled: false }));

    const result = await fetchAuthProvidersSnapshot({
      url: "/api/v1/auth/providers",
      fetchImpl: fetchMock,
      retryDelaysMs: [10, 20],
      sleepImpl: async () => {},
    });

    expect(result).toEqual({ status: "ready", googleEnabled: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("treats 404 from an older API as ready with googleEnabled: false without retrying", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("Not found", { status: 404 }));
    const sleepMock = vi.fn(async () => {});

    const result = await fetchAuthProvidersSnapshot({
      url: "/api/v1/auth/providers",
      fetchImpl: fetchMock,
      retryDelaysMs: [10, 20],
      sleepImpl: sleepMock,
    });

    expect(result).toEqual({ status: "ready", googleEnabled: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sleepMock).not.toHaveBeenCalled();
  });

  it("retries transient 502/503 cold-start responses and succeeds when backend wakes", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("Bad Gateway", { status: 502 }))
      .mockResolvedValueOnce(new Response("Service Unavailable", { status: 503 }))
      .mockResolvedValueOnce(jsonResponse({ googleEnabled: true }));
    const sleepMock = vi.fn(async () => {});

    const result = await fetchAuthProvidersSnapshot({
      url: "/api/v1/auth/providers",
      fetchImpl: fetchMock,
      retryDelaysMs: [10, 20],
      sleepImpl: sleepMock,
    });

    expect(result).toEqual({ status: "ready", googleEnabled: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(sleepMock).toHaveBeenNthCalledWith(1, 10);
    expect(sleepMock).toHaveBeenNthCalledWith(2, 20);
  });

  it("retries network errors and returns error status (not false) when exhausted", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("Failed to fetch"));
    const sleepMock = vi.fn(async () => {});

    const result = await fetchAuthProvidersSnapshot({
      url: "/api/v1/auth/providers",
      fetchImpl: fetchMock,
      retryDelaysMs: [5, 10],
      sleepImpl: sleepMock,
    });

    expect(result).toEqual({ status: "error", googleEnabled: false });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(sleepMock).toHaveBeenCalledTimes(2);
  });

  it("retries malformed JSON payloads and returns error status when exhausted", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{not-json", { status: 200 }))
      .mockResolvedValueOnce(jsonResponse({ unexpected: true }));
    const sleepMock = vi.fn(async () => {});

    const result = await fetchAuthProvidersSnapshot({
      url: "/api/v1/auth/providers",
      fetchImpl: fetchMock,
      retryDelaysMs: [5],
      sleepImpl: sleepMock,
    });

    expect(result).toEqual({ status: "error", googleEnabled: false });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleepMock).toHaveBeenCalledWith(5);
  });
});
