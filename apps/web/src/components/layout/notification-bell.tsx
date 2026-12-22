"use client";

import * as Popover from "@radix-ui/react-popover";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsLazyQuery,
  useUnreadNotificationCountQuery,
} from "../../graphql/generated";
import { useAuth } from "../../providers/auth-provider";
import { useSocket } from "../../providers/socket-provider";
import { useToast } from "../../providers/toast-provider";
import { Badge, Button } from "../ui";

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function NotificationBell() {
  const router = useRouter();
  const { status } = useAuth();
  const { socket, lastReconnectedAt } = useSocket();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [liveUnreadCount, setLiveUnreadCount] = useState<number | null>(null);

  const { data: countData, refetch: refetchCount } = useUnreadNotificationCountQuery({
    skip: status !== "authenticated",
    fetchPolicy: "network-only",
  });

  const [loadNotifications, { data: listData, loading: listLoading, refetch: refetchList }] =
    useNotificationsLazyQuery({
      fetchPolicy: "network-only",
    });

  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { loading: markingAll }] = useMarkAllNotificationsReadMutation();

  const unreadCount = liveUnreadCount ?? countData?.unreadNotificationCount ?? 0;

  useEffect(() => {
    if (countData?.unreadNotificationCount !== undefined) {
      setLiveUnreadCount(countData.unreadNotificationCount);
    }
  }, [countData?.unreadNotificationCount]);

  // Reconcile unread count on Socket.IO reconnect
  useEffect(() => {
    if (status === "authenticated" && lastReconnectedAt) {
      void refetchCount();
      if (open) {
        void refetchList?.();
      }
    }
  }, [lastReconnectedAt, status, open, refetchCount, refetchList]);

  // Subscribe to real-time notification events
  useEffect(() => {
    if (!socket) return;

    const handleNew = (event: { payload: { title: string; body: string } }) => {
      showToast({
        title: event.payload.title,
        description: event.payload.body,
        variant: "info",
      });
      if (open) {
        void loadNotifications({ variables: { unreadOnly, limit: 20 } });
      }
    };

    const handleUnreadCount = (event: { payload: { unreadCount: number } }) => {
      setLiveUnreadCount(event.payload.unreadCount);
    };

    socket.on("notification:new", handleNew);
    socket.on("notification:unread_count", handleUnreadCount);
    return () => {
      socket.off("notification:new", handleNew);
      socket.off("notification:unread_count", handleUnreadCount);
    };
  }, [socket, open, unreadOnly, loadNotifications, showToast]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      void loadNotifications({ variables: { unreadOnly, limit: 20 } });
    }
  };

  const handleToggleUnread = (nextUnreadOnly: boolean) => {
    setUnreadOnly(nextUnreadOnly);
    void loadNotifications({ variables: { unreadOnly: nextUnreadOnly, limit: 20 } });
  };

  const handleItemClick = async (id: string, isRead: boolean, actionUrl?: string | null) => {
    if (!isRead) {
      await markRead({ variables: { id } });
      setLiveUnreadCount((prev) => (prev !== null ? Math.max(0, prev - 1) : prev));
    }
    if (actionUrl) {
      setOpen(false);
      router.push(actionUrl);
    } else {
      void loadNotifications({ variables: { unreadOnly, limit: 20 } });
    }
  };

  const handleMarkAllRead = async () => {
    await markAllRead();
    setLiveUnreadCount(0);
    void loadNotifications({ variables: { unreadOnly, limit: 20 } });
  };

  const items = listData?.notifications.items ?? [];

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
          className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 ? (
            <span
              data-testid="notification-unread-badge"
              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-80 rounded-lg border border-border bg-card p-0 shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">Notifications</h2>
              {unreadCount > 0 ? <Badge variant="primary">{unreadCount}</Badge> : null}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleUnread(!unreadOnly)}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  unreadOnly
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                Unread
              </button>
              <Button
                variant="ghost"
                size="sm"
                disabled={unreadCount === 0 || markingAll}
                onClick={() => void handleMarkAllRead()}
                className="h-7 px-2 text-xs"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mark all</span>
              </Button>
            </div>
          </div>

          <div className="max-h-80 divide-y divide-border overflow-y-auto overscroll-contain">
            {listLoading && items.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                Loading notifications…
              </div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                {unreadOnly ? "No unread notifications." : "You are all caught up."}
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleItemClick(item.id, item.isRead, item.actionUrl)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                    item.isRead ? "opacity-75" : "bg-primary/5"
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      item.isRead ? "bg-transparent" : "bg-primary"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-foreground">{item.title}</p>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{item.body}</p>
                    {item.actionUrl ? (
                      <span className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-medium text-primary">
                        <span>View</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </span>
                    ) : null}
                  </div>
                </button>
              ))
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
