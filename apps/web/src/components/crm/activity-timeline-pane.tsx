"use client";

import { MessageSquarePlus, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  ActivityEntityType,
  ActivityType,
  UserStatus,
  useActivityTimelineLazyQuery,
  useLogActivityMutation,
  useOrganizationSettingsQuery,
  useOrganizationUsersQuery,
  useSoftDeleteActivityMutation,
  useUpdateActivityNoteMutation,
  type Phase3ActivityFieldsFragment,
} from "../../graphql/generated";
import { MentionComposerTextarea } from "../collaboration/mention-composer-textarea";
import { Permission, hasPermission } from "../../lib/permissions";
import { useAuth } from "../../providers/auth-provider";
import { useToast } from "../../providers/toast-provider";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  SelectField,
} from "../ui";

interface ActivityTimelinePaneProps {
  entityType: ActivityEntityType;
  entityId: string;
  initialItems: Phase3ActivityFieldsFragment[];
  initialTotalCount: number;
  initialHasNextPage: boolean;
  initialEndCursor: string | null;
  highlightedActivityId?: string | null;
  onMutated?: () => void;
}

const MENTION_RENDER_REGEX =
  /@\[([^\]]{1,160})\]\(([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\)/g;

function renderBodyWithMentions(body: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  MENTION_RENDER_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null = MENTION_RENDER_REGEX.exec(body);
  let keyIdx = 0;
  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(body.slice(lastIndex, match.index));
    }
    const displayName = match[1] ?? "teammate";
    nodes.push(
      <span
        key={`mention-${keyIdx++}`}
        className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
      >
        @{displayName}
      </span>,
    );
    lastIndex = match.index + match[0].length;
    match = MENTION_RENDER_REGEX.exec(body);
  }
  if (lastIndex < body.length) {
    nodes.push(body.slice(lastIndex));
  }
  return nodes;
}

const COMPOSER_TYPES: Array<{ value: ActivityType; label: string }> = [
  { value: ActivityType.Call, label: "Call" },
  { value: ActivityType.Meeting, label: "Meeting" },
  { value: ActivityType.Note, label: "Internal Note" },
  { value: ActivityType.Email, label: "Email" },
];

export function ActivityTimelinePane({
  entityType,
  entityId,
  initialItems,
  initialTotalCount,
  initialHasNextPage,
  initialEndCursor,
  highlightedActivityId,
  onMutated,
}: ActivityTimelinePaneProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canWrite = user ? hasPermission(user.role, Permission.ACTIVITIES_WRITE) : false;
  const canDelete = user ? hasPermission(user.role, Permission.ACTIVITIES_DELETE) : false;
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);

  const { data: settingsData } = useOrganizationSettingsQuery({
    skip: !user,
  });
  const { data: usersData } = useOrganizationUsersQuery({
    variables: { filter: { status: UserStatus.Active }, pagination: { page: 1, pageSize: 100 } },
    skip: !user || !canWrite,
  });
  const mentionUsers = (usersData?.organizationUsers.items ?? []).map((u) => ({
    id: u.id,
    fullName: u.fullName,
    role: u.role,
  }));

  useEffect(() => {
    if (!highlightedActivityId) return;
    setActiveHighlightId(highlightedActivityId);
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`activity-${highlightedActivityId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 120);
    const fadeTimer = window.setTimeout(() => {
      setActiveHighlightId((prev) => (prev === highlightedActivityId ? null : prev));
    }, 4500);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(fadeTimer);
    };
  }, [highlightedActivityId]);
  const outcomeTags = Array.isArray(settingsData?.organizationSettings?.activityOutcomeTagsJson)
    ? (settingsData.organizationSettings.activityOutcomeTagsJson as string[])
    : [];

  const [type, setType] = useState<ActivityType>(ActivityType.Call);
  const [subject, setSubject] = useState("");
  const [outcome, setOutcome] = useState("");
  const [body, setBody] = useState("");

  const [extraItems, setExtraItems] = useState<Phase3ActivityFieldsFragment[]>([]);
  const [cursorOverride, setCursorOverride] = useState<string | null | undefined>(undefined);
  const [hasNextOverride, setHasNextOverride] = useState<boolean | undefined>(undefined);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");

  const [logActivity, { loading: logging }] = useLogActivityMutation();
  const [updateNote, { loading: updating }] = useUpdateActivityNoteMutation();
  const [softDeleteActivity, { loading: deleting }] = useSoftDeleteActivityMutation();
  const [fetchTimeline, { loading: loadingMore }] = useActivityTimelineLazyQuery({
    fetchPolicy: "network-only",
  });

  const items = [...initialItems, ...extraItems];
  const hasNextPage = hasNextOverride ?? initialHasNextPage;
  const endCursor = cursorOverride === undefined ? initialEndCursor : cursorOverride;

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    try {
      await logActivity({
        variables: {
          input: {
            type,
            subject: subject.trim(),
            outcome: outcome || null,
            body: body.trim() || null,
            companyId: entityType === ActivityEntityType.Company ? entityId : undefined,
            contactId: entityType === ActivityEntityType.Contact ? entityId : undefined,
            dealId: entityType === ActivityEntityType.Deal ? entityId : undefined,
            leadId: entityType === ActivityEntityType.Lead ? entityId : undefined,
          },
        },
      });
      setSubject("");
      setOutcome("");
      setBody("");
      setExtraItems([]);
      setCursorOverride(undefined);
      setHasNextOverride(undefined);
      onMutated?.();
      showToast({ title: "Activity logged", variant: "success" });
    } catch (err) {
      showToast({
        title: "Failed to log activity",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleLoadMore = async () => {
    if (!endCursor) return;
    const res = await fetchTimeline({
      variables: {
        entityType,
        entityId,
        cursor: endCursor,
        limit: 25,
      },
    });
    const page = res.data?.activities;
    if (page) {
      setExtraItems((prev) => {
        const seen = new Set([...initialItems, ...prev].map((i) => i.id));
        const next = page.items.filter((i) => !seen.has(i.id));
        return [...prev, ...next];
      });
      setHasNextOverride(page.pageInfo?.hasNextPage ?? false);
      setCursorOverride(page.pageInfo?.endCursor ?? null);
    }
  };

  const handleSaveEdit = async (id: string) => {
    try {
      await updateNote({
        variables: {
          id,
          input: { body: editBody },
        },
      });
      setEditingId(null);
      onMutated?.();
      showToast({ title: "Note updated", variant: "success" });
    } catch (err) {
      showToast({
        title: "Unable to update note",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await softDeleteActivity({ variables: { id } });
      setExtraItems((prev) => prev.filter((item) => item.id !== id));
      onMutated?.();
      showToast({ title: "Activity deleted", variant: "success" });
    } catch (err) {
      showToast({
        title: "Unable to delete activity",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Communication Timeline</CardTitle>
        <CardDescription>{initialTotalCount} recorded interactions</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {canWrite ? (
          <form
            onSubmit={(e) => void handleLogSubmit(e)}
            className="space-y-3 rounded-lg border border-border bg-muted/30 p-4"
            aria-label="Log new activity"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="timeline-activity-type"
                  className="text-xs font-medium text-foreground"
                >
                  Interaction type
                </label>
                <SelectField
                  id="timeline-activity-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as ActivityType)}
                >
                  {COMPOSER_TYPES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectField>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="timeline-activity-outcome"
                  className="text-xs font-medium text-foreground"
                >
                  Outcome tag
                </label>
                <SelectField
                  id="timeline-activity-outcome"
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                >
                  <option value="">No outcome tag</option>
                  {outcomeTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="timeline-activity-subject"
                className="text-xs font-medium text-foreground"
              >
                Subject
              </label>
              <Input
                id="timeline-activity-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Discovery call on Q2 rollout"
                required
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="timeline-activity-body"
                className="text-xs font-medium text-foreground"
              >
                Notes (type @ to mention a teammate)
              </label>
              <MentionComposerTextarea
                id="timeline-activity-body"
                value={body}
                onChange={setBody}
                users={mentionUsers}
                placeholder="Key takeaways, objections, or next steps... Type @ to mention a teammate."
                rows={3}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={logging || !subject.trim()}>
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                <span>{logging ? "Logging..." : "Log Activity"}</span>
              </Button>
            </div>
          </form>
        ) : null}

        {items.length === 0 ? (
          <EmptyState
            title="No activities yet"
            description="Calls, meetings, emails, and internal notes will appear here chronologically."
          />
        ) : (
          <ol className="space-y-3" aria-label="Activity timeline">
            {items.map((item) => (
              <li
                key={item.id}
                id={`activity-${item.id}`}
                className={`rounded-lg border p-4 transition-all duration-300 ${
                  activeHighlightId === item.id
                    ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                    : "border-border bg-card"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={item.type === ActivityType.EmailEngagement ? "success" : "primary"}
                      >
                        {item.type === ActivityType.EmailEngagement
                          ? "EMAIL ENGAGEMENT"
                          : item.type}
                      </Badge>
                      {item.outcome ? <Badge variant="neutral">{item.outcome}</Badge> : null}
                      {item.type === ActivityType.EmailEngagement &&
                      item.metadataJson &&
                      typeof item.metadataJson === "object" ? (
                        <Badge variant="warning">
                          {(item.metadataJson as Record<string, unknown>).eventType === "CLICK"
                            ? `Clicked (${String((item.metadataJson as Record<string, unknown>).clickCount ?? 1)})`
                            : `Opened (${String((item.metadataJson as Record<string, unknown>).openCount ?? 1)})`}
                        </Badge>
                      ) : null}
                      <span className="text-sm font-medium text-foreground">{item.subject}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.actor?.fullName ?? "System"} ·{" "}
                      {new Date(item.occurredAt).toLocaleString()}
                      {item.editedAt ? " · edited" : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    {canWrite ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit ${item.subject}`}
                        onClick={() => {
                          setEditingId(item.id);
                          setEditBody(item.body ?? "");
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    ) : null}
                    {canDelete ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deleting}
                        aria-label={`Delete ${item.subject}`}
                        onClick={() => void handleDelete(item.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                </div>

                {editingId === item.id ? (
                  <div className="mt-3 space-y-2">
                    <MentionComposerTextarea
                      ariaLabel="Edit note body"
                      value={editBody}
                      onChange={setEditBody}
                      users={mentionUsers}
                      rows={3}
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={updating}
                        onClick={() => void handleSaveEdit(item.id)}
                      >
                        {updating ? "Saving..." : "Save"}
                      </Button>
                    </div>
                  </div>
                ) : item.body ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">
                    {renderBodyWithMentions(item.body)}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        )}

        {hasNextPage ? (
          <div className="flex justify-center pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={loadingMore}
              onClick={() => void handleLoadMore()}
            >
              {loadingMore ? "Loading..." : "Load older activities"}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
