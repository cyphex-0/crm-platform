"use client";

import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorFallback,
  Input,
  SelectField,
  SkeletonTable,
  SlideOverDrawer,
} from "../../../components/ui";
import { useAuditLogsQuery, useOrganizationUsersQuery } from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";

export default function AuditLogPage() {
  const { user } = useAuth();
  const canRead = user ? hasPermission(user.role, Permission.AUDIT_LOG_READ) : false;

  const [actionFilter, setActionFilter] = useState("");
  const [entityTypeFilter, setEntityTypeFilter] = useState("");
  const [actorIdFilter, setActorIdFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);

  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  const { data: usersData } = useOrganizationUsersQuery({
    variables: { pagination: { page: 1, pageSize: 100 } },
    skip: !canRead,
  });

  const { data, loading, error, refetch } = useAuditLogsQuery({
    skip: !canRead,
    variables: {
      filter: {
        action: actionFilter.trim() || undefined,
        entityType: entityTypeFilter.trim() || undefined,
        actorId: actorIdFilter || undefined,
        fromDate: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
        toDate: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined,
      },
      pagination: { page, pageSize: 25 },
    },
  });

  if (!canRead) {
    return (
      <ErrorFallback
        title="Access denied"
        message="Only workspace Admins can view the immutable Audit Log."
      />
    );
  }

  const auditPage = data?.auditLogs;
  const entries = auditPage?.items ?? [];
  const selectedEntry = entries.find((item) => item.id === selectedEntryId) ?? null;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Immutable Audit Log
        </h1>
        <p className="text-sm text-muted-foreground">
          Append-only security and governance trail across workspace mutations, sessions, and record
          purges.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Audit Events</CardTitle>
          <CardDescription>
            Sensitive fields (passwords, tokens, hashes, secrets) are redacted prior to persistence.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-5">
            <Input
              aria-label="Filter by action"
              placeholder="Action (e.g. USER_INVITED)…"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
            />
            <SelectField
              aria-label="Filter by entity type"
              value={entityTypeFilter}
              onChange={(e) => {
                setEntityTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All entities</option>
              <option value="ORGANIZATION">ORGANIZATION</option>
              <option value="ORGANIZATION_SETTINGS">ORGANIZATION_SETTINGS</option>
              <option value="ORGANIZATION_CURRENCY_RATE">ORGANIZATION_CURRENCY_RATE</option>
              <option value="USER">USER</option>
              <option value="INVITATION">INVITATION</option>
              <option value="REFRESH_SESSION">REFRESH_SESSION</option>
              <option value="PIPELINE_STAGE">PIPELINE_STAGE</option>
              <option value="WIN_LOSS_REASON">WIN_LOSS_REASON</option>
            </SelectField>
            <SelectField
              aria-label="Filter by actor"
              value={actorIdFilter}
              onChange={(e) => {
                setActorIdFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All actors</option>
              {usersData?.organizationUsers.items.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.role})
                </option>
              ))}
            </SelectField>
            <Input
              aria-label="From date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
            />
            <Input
              aria-label="To date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          {loading && !data ? (
            <SkeletonTable rows={6} columns={5} />
          ) : error ? (
            <ErrorFallback
              title="Unable to load audit logs"
              message={error.message}
              onRetry={() => void refetch()}
            />
          ) : entries.length === 0 ? (
            <EmptyState
              title="No audit log entries match your filters"
              description="Adjust or clear filters above to inspect workspace history."
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Timestamp</th>
                    <th className="px-4 py-2.5 font-medium">Actor</th>
                    <th className="px-4 py-2.5 font-medium">Action</th>
                    <th className="px-4 py-2.5 font-medium">Entity</th>
                    <th className="px-4 py-2.5 font-medium">Changed fields</th>
                    <th className="px-4 py-2.5 text-right font-medium">Diff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {entries.map((entry) => (
                    <tr key={entry.id}>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground">
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: "short",
                          timeStyle: "medium",
                        }).format(new Date(entry.createdAt))}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">
                          {entry.actor?.fullName ?? "System"}
                        </div>
                        {entry.actorRole ? (
                          <div className="text-xs text-muted-foreground">{entry.actorRole}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">
                          {entry.action}
                        </code>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium">{entry.entityType}</div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {entry.entityId.slice(0, 8)}…
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {entry.changedFieldsJson.slice(0, 4).map((field) => (
                            <Badge key={field} variant="neutral">
                              {field}
                            </Badge>
                          ))}
                          {entry.changedFieldsJson.length > 4 ? (
                            <Badge variant="neutral">+{entry.changedFieldsJson.length - 4}</Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedEntryId(entry.id)}
                        >
                          Inspect diff
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {auditPage && auditPage.totalPages > 1 ? (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span className="tabular-nums">
                Page {auditPage.page} of {auditPage.totalPages} ({auditPage.totalCount} events)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= auditPage.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <SlideOverDrawer
        open={Boolean(selectedEntry)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedEntryId(null);
          }
        }}
        title={selectedEntry ? selectedEntry.action : "Audit event details"}
        description={
          selectedEntry ? `${selectedEntry.entityType} (${selectedEntry.entityId})` : undefined
        }
      >
        {selectedEntry ? (
          <div className="space-y-6 text-sm">
            <dl className="grid gap-3 rounded-md border border-border bg-muted/30 p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Actor</dt>
                <dd className="mt-0.5 font-medium">
                  {selectedEntry.actor?.fullName ?? "System"} ({selectedEntry.actorRole ?? "SYSTEM"}
                  )
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Request ID</dt>
                <dd className="mt-0.5 font-mono text-xs">{selectedEntry.requestId ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">IP Address</dt>
                <dd className="mt-0.5 font-mono text-xs">{selectedEntry.ipAddress ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Timestamp</dt>
                <dd className="mt-0.5 tabular-nums">{selectedEntry.createdAt}</dd>
              </div>
            </dl>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Changed Fields
              </h3>
              {selectedEntry.changedFieldsJson.length === 0 ? (
                <p className="text-xs text-muted-foreground">No field diffs recorded.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedEntry.changedFieldsJson.map((field) => (
                    <Badge key={field} variant="primary">
                      {field}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Before JSON
                </h3>
                <pre className="max-h-80 overflow-auto rounded-md border border-border bg-background p-3 font-mono text-xs text-foreground">
                  {selectedEntry.beforeJson
                    ? JSON.stringify(selectedEntry.beforeJson, null, 2)
                    : "null"}
                </pre>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  After JSON
                </h3>
                <pre className="max-h-80 overflow-auto rounded-md border border-border bg-background p-3 font-mono text-xs text-foreground">
                  {selectedEntry.afterJson
                    ? JSON.stringify(selectedEntry.afterJson, null, 2)
                    : "null"}
                </pre>
              </div>
            </div>
          </div>
        ) : null}
      </SlideOverDrawer>
    </div>
  );
}
