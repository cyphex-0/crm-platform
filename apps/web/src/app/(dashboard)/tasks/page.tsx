"use client";

import { AlertCircle, CheckCircle2, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  TaskBucket,
  TaskPriority,
  TaskType,
  useCompleteTaskMutation,
  useCreateTaskMutation,
  useOrganizationUsersQuery,
  useSoftDeleteTaskMutation,
  useTasksQuery,
  type Phase5TaskFieldsFragment,
} from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  ErrorFallback,
  Input,
  ModalDialog,
  Pagination,
  SelectField,
  SkeletonTable,
  Textarea,
} from "../../../components/ui";

const BUCKETS: readonly { id: TaskBucket; label: string }[] = [
  { id: TaskBucket.Overdue, label: "Overdue" },
  { id: TaskBucket.DueToday, label: "Due Today" },
  { id: TaskBucket.Upcoming, label: "Upcoming" },
  { id: TaskBucket.Completed, label: "Completed" },
];

const PRIORITY_VARIANT: Record<TaskPriority, "neutral" | "primary" | "warning" | "destructive"> = {
  LOW: "neutral",
  MEDIUM: "primary",
  HIGH: "warning",
  URGENT: "destructive",
};

function parsePositiveInt(value: string | null, fallback: number, max = 100): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(max, Math.trunc(parsed));
}

export default function TasksPage() {
  return (
    <Suspense fallback={<SkeletonTable rows={4} columns={4} />}>
      <TasksPageContent />
    </Suspense>
  );
}

function TasksPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const initialBucketParam = params.get("bucket") as TaskBucket | null;
  const initialBucket =
    initialBucketParam && BUCKETS.some((b) => b.id === initialBucketParam)
      ? initialBucketParam
      : TaskBucket.DueToday;

  const [bucket, setBucket] = useState<TaskBucket>(initialBucket);
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [page, setPage] = useState(() => parsePositiveInt(params.get("page"), 1, 100_000));
  const [pageSize, setPageSize] = useState(() => parsePositiveInt(params.get("pageSize"), 20, 100));
  const [createOpen, setCreateOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<Phase5TaskFieldsFragment | null>(null);
  const [completionNote, setCompletionNote] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Phase5TaskFieldsFragment | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<TaskType>(TaskType.FollowUp);
  const [priority, setPriority] = useState<TaskPriority>(TaskPriority.Medium);
  const [dueAt, setDueAt] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  });
  const [assigneeId, setAssigneeId] = useState("");

  const canRead = Boolean(user && hasPermission(user.role, Permission.TASKS_READ));
  const canWrite = Boolean(user && hasPermission(user.role, Permission.TASKS_WRITE));
  const canDelete = Boolean(user && hasPermission(user.role, Permission.TASKS_DELETE));
  const canReadUsers = Boolean(user && hasPermission(user.role, Permission.USERS_READ));

  useEffect(() => {
    const next = new URLSearchParams();
    if (bucket !== TaskBucket.DueToday) next.set("bucket", bucket);
    if (search.trim()) next.set("search", search.trim());
    if (page > 1) next.set("page", String(page));
    if (pageSize !== 20) next.set("pageSize", String(pageSize));
    const nextQuery = next.toString();
    if (nextQuery !== params.toString()) {
      router.replace(nextQuery ? `/tasks?${nextQuery}` : "/tasks");
    }
  }, [bucket, search, page, pageSize, params, router]);

  const { data, loading, error, refetch } = useTasksQuery({
    variables: {
      filter: {
        bucket,
        search: search.trim() || undefined,
      },
      pagination: { page, pageSize },
    },
    skip: !canRead,
    fetchPolicy: "cache-and-network",
  });

  const { data: usersData } = useOrganizationUsersQuery({
    variables: { pagination: { page: 1, pageSize: 100 } },
    skip: !canReadUsers,
  });

  const [createTask, { loading: creating }] = useCreateTaskMutation();
  const [completeTask, { loading: completing }] = useCompleteTaskMutation();
  const [softDeleteTask, { loading: deleting }] = useSoftDeleteTaskMutation();

  const tasks = data?.tasks.items ?? [];
  const pageInfo = data?.tasks;
  const activeUsers = (usersData?.organizationUsers.items ?? []).filter(
    (u) => u.status === "ACTIVE",
  );

  useEffect(() => {
    if (pageInfo && pageInfo.totalPages > 0 && page > pageInfo.totalPages) {
      setPage(pageInfo.totalPages);
    }
  }, [pageInfo, page]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueAt) return;
    try {
      await createTask({
        variables: {
          input: {
            title: title.trim(),
            description: description.trim() || null,
            type,
            priority,
            dueAt: new Date(dueAt).toISOString(),
            assigneeId: assigneeId || user?.id || null,
          },
        },
      });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      showToast({ title: "Task scheduled", variant: "success" });
      await refetch();
    } catch (error) {
      showToast({
        title: "Failed to schedule task",
        description: error instanceof Error ? error.message : undefined,
        variant: "error",
      });
    }
  };

  const handleCompleteTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget) return;
    try {
      await completeTask({
        variables: {
          id: completeTarget.id,
          completionNote: completionNote.trim() || null,
        },
      });
      setCompleteTarget(null);
      setCompletionNote("");
      showToast({ title: "Task completed", variant: "success" });
      await refetch();
    } catch (error) {
      showToast({
        title: "Failed to complete task",
        description: error instanceof Error ? error.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDeleteTask = async () => {
    if (!deleteTarget) return;
    try {
      await softDeleteTask({
        variables: { id: deleteTarget.id, version: deleteTarget.version },
      });
      setDeleteTarget(null);
      showToast({ title: "Task moved to Recycle Bin", variant: "success" });
      await refetch();
    } catch (error) {
      showToast({
        title: "Failed to delete task",
        description: error instanceof Error ? error.message : undefined,
        variant: "error",
      });
    }
  };

  if (!canRead) {
    return <ErrorFallback title="Task access unavailable" message="Your role cannot view tasks." />;
  }
  if (error && !data) {
    return (
      <ErrorFallback
        title="Unable to load tasks"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Follow-Up Tasks</h1>
          <p className="text-sm text-muted-foreground">
            Stay ahead of scheduled calls, demos, and callbacks with automated reminders.
            {pageInfo ? ` (${pageInfo.totalCount} total)` : ""}
          </p>
        </div>

        {canWrite ? (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Task</span>
          </Button>
        ) : null}
      </div>

      {/* Bucket Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {BUCKETS.map((item) => {
            const active = bucket === item.id;
            const isOverdueTab = item.id === TaskBucket.Overdue;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setBucket(item.id);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? isOverdueTab
                      ? "border-destructive bg-destructive/10 text-destructive"
                      : "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {isOverdueTab ? <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative min-w-56">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search tasks…"
            aria-label="Search tasks"
            className="h-9 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
      </div>

      {loading && tasks.length === 0 ? (
        <SkeletonTable rows={4} columns={4} />
      ) : tasks.length === 0 ? (
        <EmptyState
          title={`No ${bucket.toLowerCase().replace("_", " ")} tasks`}
          description="Schedule a follow-up call, meeting, or email to keep deals moving."
        />
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const isOverdue =
              task.status !== "COMPLETED" &&
              task.status !== "CANCELLED" &&
              new Date(task.dueAt).getTime() < Date.now();
            return (
              <Card
                key={task.id}
                className={isOverdue ? "border-destructive/50 bg-destructive/5" : undefined}
              >
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-foreground">{task.title}</p>
                      <Badge variant="neutral">{task.type}</Badge>
                      <Badge variant={PRIORITY_VARIANT[task.priority]}>{task.priority}</Badge>
                      {isOverdue ? <Badge variant="destructive">Overdue</Badge> : null}
                    </div>
                    {task.description ? (
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {task.description}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        Due: {new Date(task.dueAt).toLocaleString()}
                      </span>
                      <span>Assignee: {task.assignee?.fullName ?? "—"}</span>
                      {task.deal ? (
                        <Link
                          href={`/deals/${task.deal.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          Deal: {task.deal.title}
                        </Link>
                      ) : null}
                      {task.lead ? (
                        <Link
                          href={`/leads/${task.lead.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          Lead: {task.lead.firstName} {task.lead.lastName}
                        </Link>
                      ) : null}
                      {task.contact ? (
                        <Link
                          href={`/contacts/${task.contact.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          Contact: {task.contact.firstName} {task.contact.lastName}
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {canWrite && task.status !== "COMPLETED" ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setCompleteTarget(task);
                          setCompletionNote("");
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Complete</span>
                      </Button>
                    ) : null}
                    {canDelete ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${task.title}`}
                        onClick={() => setDeleteTarget(task)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {pageInfo ? (
        <Pagination
          page={pageInfo.page}
          pageSize={pageInfo.pageSize}
          totalCount={pageInfo.totalCount}
          totalPages={pageInfo.totalPages}
          itemLabel="tasks"
          loading={loading}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      ) : null}

      <ModalDialog open={createOpen} onOpenChange={setCreateOpen} title="Schedule Follow-Up Task">
        <form onSubmit={(e) => void handleCreateTask(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Title</span>
            <Input
              placeholder="e.g. Follow up on ERP proposal…"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Type</span>
              <SelectField value={type} onChange={(e) => setType(e.target.value as TaskType)}>
                <option value={TaskType.FollowUp}>Follow-Up</option>
                <option value={TaskType.Call}>Call</option>
                <option value={TaskType.Meeting}>Meeting</option>
                <option value={TaskType.Demo}>Demo</option>
                <option value={TaskType.Email}>Email</option>
              </SelectField>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Priority</span>
              <SelectField
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                <option value={TaskPriority.Low}>Low</option>
                <option value={TaskPriority.Medium}>Medium</option>
                <option value={TaskPriority.High}>High</option>
                <option value={TaskPriority.Urgent}>Urgent</option>
              </SelectField>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Due Date & Time</span>
              <Input
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                required
              />
            </label>

            {canReadUsers ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-foreground">Assignee</span>
                <SelectField
                  value={assigneeId || user?.id || ""}
                  onChange={(e) => setAssigneeId(e.target.value)}
                >
                  {activeUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName}
                    </option>
                  ))}
                </SelectField>
              </label>
            ) : null}
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Notes (optional)</span>
            <Textarea
              rows={3}
              placeholder="Context or talking points…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? "Scheduling…" : "Schedule Task"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(completeTarget)}
        onOpenChange={(next) => {
          if (!next) setCompleteTarget(null);
        }}
        title="Complete Task"
        description={
          completeTarget
            ? `Mark "${completeTarget.title}" complete and log activity on any linked record.`
            : undefined
        }
      >
        <form onSubmit={(e) => void handleCompleteTask(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Completion Note (optional)</span>
            <Textarea
              rows={3}
              placeholder="Outcome of the call or follow-up…"
              value={completionNote}
              onChange={(e) => setCompletionNote(e.target.value)}
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCompleteTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={completing}>
              {completing ? "Completing…" : "Complete Task"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null);
        }}
        title="Delete Task"
        description={deleteTarget ? `Move "${deleteTarget.title}" to the Recycle Bin?` : ""}
        confirmLabel="Move to Recycle Bin"
        destructive
        loading={deleting}
        onConfirm={() => void handleDeleteTask()}
      />
    </div>
  );
}
