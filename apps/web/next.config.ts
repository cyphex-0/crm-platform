import type { NextConfig } from "next";

const rawProxyTarget = process.env.API_PROXY_TARGET?.trim();
const apiProxyTarget =
  rawProxyTarget && rawProxyTarget.length > 0 ? rawProxyTarget.replace(/\/+$/, "") : undefined;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  transpilePackages: ["@bizpilot/shared"],
  ...(apiProxyTarget && !process.env.NEXT_PUBLIC_API_URL?.trim()
    ? { env: { NEXT_PUBLIC_API_URL: "" } }
    : {}),
  ...(apiProxyTarget
    ? {
        async rewrites() {
          return [
            {
              source: "/api/v1/:path*",
              destination: `${apiProxyTarget}/api/v1/:path*`,
            },
            {
              source: "/graphql",
              destination: `${apiProxyTarget}/graphql`,
            },
            {
              source: "/health/:path*",
              destination: `${apiProxyTarget}/health/:path*`,
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
