"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorFallback,
  SkeletonTable,
} from "../../../components/ui";
import {
  RecycleBinEntityType,
  usePurgeSoftDeletedRecordMutation,
  useRecycleBinItemsQuery,
  useRestoreSoftDeletedRecordMutation,
} from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

const ENTITY_TABS: ReadonlyArray<{ value: RecycleBinEntityType; label: string }> = [
  { value: RecycleBinEntityType.Lead, label: "Leads" },
  { value: RecycleBinEntityType.Contact, label: "Contacts" },
  { value: RecycleBinEntityType.Company, label: "Companies" },
  { value: RecycleBinEntityType.Deal, label: "Deals" },
  { value: RecycleBinEntityType.Task, label: "Tasks" },
  { value: RecycleBinEntityType.Quotation, label: "Quotations" },
  { value: RecycleBinEntityType.CatalogItem, label: "Catalog" },
  { value: RecycleBinEntityType.EmailTemplate, label: "Email Templates" },
];

export default function RecycleBinPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canRead = user ? hasPermission(user.role, Permission.RECYCLE_BIN_READ) : false;

  const [activeType, setActiveType] = useState<RecycleBinEntityType>(RecycleBinEntityType.Lead);
  const [page, setPage] = useState(1);
  const [restoreTarget, setRestoreTarget] = useState<{ id: string; displayName: string } | null>(
    null,
  );
  const [purgeTarget, setPurgeTarget] = useState<{ id: string; displayName: string } | null>(null);

  const { data, loading, error, refetch } = useRecycleBinItemsQuery({
    skip: !canRead,
    variables: {
      entityType: activeType,
      pagination: { page, pageSize: 25 },
    },
  });

  const [restoreRecord, { loading: restoring }] = useRestoreSoftDeletedRecordMutation();
  const [purgeRecord, { loading: purging }] = usePurgeSoftDeletedRecordMutation();

  if (!canRead) {
    return (
      <ErrorFallback
        title="Access denied"
        message="Only workspace Admins can access the Recycle Bin."
      />
    );
  }

  const binPage = data?.recycleBinItems;
  const items = binPage?.items ?? [];

  const handleConfirmRestore = async () => {
    if (!restoreTarget) {
      return;
    }
    try {
      await restoreRecord({
        variables: { entityType: activeType, id: restoreTarget.id },
      });
      await refetch();
      setRestoreTarget(null);
      showToast({ title: "Record restored", variant: "success" });
    } catch (err) {
      showToast({
        title: "Restore failed",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleConfirmPurge = async () => {
    if (!purgeTarget) {
      return;
    }
    try {
      await purgeRecord({
        variables: { entityType: activeType, id: purgeTarget.id },
      });
      await refetch();
      setPurgeTarget(null);
      showToast({ title: "Record permanently purged", variant: "success" });
    } catch (err) {
      showToast({
        title: "Purge failed",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Recycle Bin</h1>
        <p className="text-sm text-muted-foreground">
          Restore soft-deleted CRM records with conflict validation or permanently purge them while
          preserving immutable Audit Log trails.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Soft-Deleted Records</CardTitle>
          <CardDescription>
            Select an entity type below to inspect recoverable records.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs.Root
            value={activeType}
            onValueChange={(value) => {
              setActiveType(value as RecycleBinEntityType);
              setPage(1);
            }}
          >
            <Tabs.List className="flex flex-wrap gap-1 rounded-md border border-border bg-muted p-1">
              {ENTITY_TABS.map((tab) => (
                <Tabs.Trigger
                  key={tab.value}
                  value={tab.value}
                  className="rounded px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  {tab.label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs.Root>

          {loading && !data ? (
            <SkeletonTable rows={4} columns={4} />
          ) : error ? (
            <ErrorFallback
              title="Unable to load Recycle Bin items"
              message={error.message}
              onRetry={() => void refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title={`No deleted ${ENTITY_TABS.find((t) => t.value === activeType)?.label.toLowerCase() ?? "records"}`}
              description="Soft-deleted records in this category will appear here for restoration or Admin purge."
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Record</th>
                    <th className="px-4 py-2.5 font-medium">Deleted by</th>
                    <th className="px-4 py-2.5 font-medium">Deleted at</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{item.displayName}</div>
                        {item.subtitle ? (
                          <div className="text-xs text-muted-foreground">{item.subtitle}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {item.deletedBy?.fullName ?? item.deletedById ?? "System"}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(new Date(item.deletedAt))}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setRestoreTarget({ id: item.id, displayName: item.displayName })
                            }
                          >
                            Restore
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              setPurgeTarget({ id: item.id, displayName: item.displayName })
                            }
                          >
                            Purge
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {binPage && binPage.totalPages > 1 ? (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span className="tabular-nums">
                Page {binPage.page} of {binPage.totalPages} ({binPage.totalCount} items)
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
                  disabled={page >= binPage.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRestoreTarget(null);
          }
        }}
        title="Restore deleted record"
        description={`Restore "${restoreTarget?.displayName ?? ""}" back to active workspace views?`}
        confirmLabel="Restore record"
        loading={restoring}
        onConfirm={handleConfirmRestore}
      />

      <ConfirmDialog
        open={Boolean(purgeTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setPurgeTarget(null);
          }
        }}
        title="Permanently purge record"
        description={`This permanently deletes "${purgeTarget?.displayName ?? ""}". Audit Log history will remain preserved.`}
        confirmLabel="Purge permanently"
        destructive
        loading={purging}
        onConfirm={handleConfirmPurge}
      />
    </div>
  );
}
