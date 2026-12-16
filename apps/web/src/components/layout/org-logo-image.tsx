"use client";

import { useEffect, useState } from "react";
import { getAccessToken } from "../../lib/auth-session";
import { publicEnv } from "../../lib/env";
import { useAuth } from "../../providers/auth-provider";

export interface OrgLogoImageProps {
  organizationName: string;
  hasLogo: boolean;
  cacheKey?: string | null;
  size?: "sm" | "lg";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "BP";
  }
  if (parts.length === 1) {
    return (parts[0] ?? "BP").slice(0, 2).toUpperCase();
  }
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

export function OrgLogoImage({
  organizationName,
  hasLogo,
  cacheKey,
  size = "sm",
}: OrgLogoImageProps) {
  const { status } = useAuth();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!hasLogo || status !== "authenticated") {
      setObjectUrl(null);
      return;
    }

    const token = getAccessToken();
    if (!token) {
      setObjectUrl(null);
      return;
    }

    const controller = new AbortController();
    let createdUrl: string | null = null;

    fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/organizations/logo`, {
      method: "GET",
      credentials: "include",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          return null;
        }
        const blob = await res.blob();
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
        return createdUrl;
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setObjectUrl(null);
        }
      });

    return () => {
      controller.abort();
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [hasLogo, status, cacheKey]);

  const boxClass = size === "lg" ? "h-14 w-14 text-base" : "h-9 w-9 text-xs";
  const px = size === "lg" ? 56 : 36;

  if (objectUrl) {
    return (
      <img
        src={objectUrl}
        alt={`${organizationName} logo`}
        width={px}
        height={px}
        className={`${boxClass} shrink-0 rounded-md border border-border bg-card object-cover`}
      />
    );
  }

  return (
    <div
      aria-label={`${organizationName} initials`}
      className={`${boxClass} flex shrink-0 items-center justify-center rounded-md border border-border bg-muted font-semibold text-foreground`}
    >
      {getInitials(organizationName)}
    </div>
  );
}
