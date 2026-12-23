"use client";

import type { DealPresenceParticipant } from "@bizpilot/shared";

const AVATAR_TONES = [
  "bg-blue-700 text-white",
  "bg-teal-700 text-white",
  "bg-slate-700 text-white",
  "bg-indigo-700 text-white",
  "bg-amber-700 text-white",
  "bg-emerald-700 text-white",
] as const;

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function getToneClass(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length]!;
}

export interface PresenceAvatarStackProps {
  viewers: DealPresenceParticipant[];
  currentUserId?: string;
  maxVisible?: number;
}

/**
 * Displays deduplicated live deal viewers as accessible high-contrast initials avatars
 * with `fullName` tooltips and overflow count.
 */
export function PresenceAvatarStack({
  viewers,
  currentUserId,
  maxVisible = 4,
}: PresenceAvatarStackProps) {
  if (viewers.length === 0) {
    return null;
  }

  const ordered = [...viewers].sort((a, b) => {
    if (a.userId === currentUserId) return -1;
    if (b.userId === currentUserId) return 1;
    return a.fullName.localeCompare(b.fullName);
  });

  const visible = ordered.slice(0, maxVisible);
  const overflowCount = Math.max(0, ordered.length - visible.length);
  const label =
    ordered.length === 1
      ? ordered[0]?.userId === currentUserId
        ? "Only you are viewing this deal"
        : `${ordered[0]?.fullName ?? "1 teammate"} is viewing this deal`
      : `${ordered.length} people viewing this deal`;

  return (
    <div
      className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-2.5 py-1"
      aria-label={label}
      role="status"
      aria-live="polite"
    >
      <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" aria-hidden="true" />
      <div className="flex -space-x-2">
        {visible.map((viewer) => {
          const isSelf = viewer.userId === currentUserId;
          const displayName = isSelf ? `${viewer.fullName} (You)` : viewer.fullName;
          return (
            <span
              key={viewer.userId}
              title={displayName}
              aria-label={displayName}
              tabIndex={0}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-card text-[11px] font-semibold leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${getToneClass(viewer.userId)}`}
            >
              {getInitials(viewer.fullName)}
            </span>
          );
        })}
        {overflowCount > 0 ? (
          <span
            title={ordered
              .slice(maxVisible)
              .map((v) => v.fullName)
              .join(", ")}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-muted text-[11px] font-semibold text-foreground"
          >
            +{overflowCount}
          </span>
        ) : null}
      </div>
      <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
        {ordered.length === 1 && ordered[0]?.userId === currentUserId
          ? "1 viewing"
          : `${ordered.length} viewing`}
      </span>
    </div>
  );
}
