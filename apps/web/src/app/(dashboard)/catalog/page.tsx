"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { CatalogItemModal } from "../../../components/catalog/catalog-item-modal";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  Input,
  SkeletonTable,
} from "../../../components/ui";
import {
  useCatalogItemsQuery,
  useOrganizationSettingsQuery,
  useSoftDeleteCatalogItemMutation,
  type CatalogItemsQuery,
} from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

type CatalogItemRow = CatalogItemsQuery["catalogItems"]["items"][number];

export default function CatalogPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogItemRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CatalogItemRow | null>(null);

  const canManage = Boolean(user && hasPermission(user.role, Permission.CATALOG_MANAGE));

  const { data: settingsData } = useOrganizationSettingsQuery({ fetchPolicy: "cache-first" });
  const { data, loading, refetch } = useCatalogItemsQuery({
    variables: {
      filter: {
        search: search.trim() || undefined,
        isActive: activeFilter === "all" ? undefined : activeFilter === "active",
      },
      pagination: { page, pageSize: 20 },
    },
    fetchPolicy: "cache-and-network",
  });
  const [softDelete, { loading: deleting }] = useSoftDeleteCatalogItemMutation();

  const items = data?.catalogItems.items ?? [];
  const totalPages = data?.catalogItems.totalPages ?? 0;
  const defaultCurrency = settingsData?.organizationSettings.defaultCurrency ?? "USD";
  const defaultTaxRate = settingsData?.organizationSettings.defaultTaxRate ?? "0.00";

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await softDelete({ variables: { id: deleteTarget.id, version: deleteTarget.version } });
      showToast({ title: "Catalog item deleted", variant: "success" });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      showToast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete catalog item.",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Product &amp; Service Catalog
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage standardized SKUs, unit prices, default taxes, and maximum discount caps.
          </p>
        </div>
        {canManage ? (
          <Button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Item</span>
          </Button>
        ) : null}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by SKU, name, or category…"
              className="pl-9"
              aria-label="Search catalog items"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value as "all" | "active" | "inactive");
              setPage(1);
            }}
            className="h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>
        </CardContent>
      </Card>

      {loading && items.length === 0 ? (
        <SkeletonTable rows={5} columns={6} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No catalog items yet"
          description="Add products or service packages to speed up quotation building."
          action={
            canManage ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add first item</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 text-right font-medium">Unit Price</th>
                  <th className="px-4 py-3 text-right font-medium">Tax %</th>
                  <th className="px-4 py-3 text-right font-medium">Max Disc %</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {canManage ? <th className="px-4 py-3 text-right font-medium">Actions</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-foreground">
                      {item.sku}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{item.name}</p>
                      <p className="text-xs text-muted-foreground">per {item.unit}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {item.category ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">
                      {item.currency}{" "}
                      {Number(item.unitPrice).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {Number(item.defaultTaxRate).toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {Number(item.maxDiscountPercent).toFixed(2)}%
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={item.isActive ? "success" : "neutral"}>
                        {item.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    {canManage ? (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-label={`Edit ${item.name}`}
                            onClick={() => {
                              setEditing(item);
                              setModalOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-label={`Delete ${item.name}`}
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      )}

      <CatalogItemModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        item={editing}
        defaultCurrency={defaultCurrency}
        defaultTaxRate={defaultTaxRate}
        onSaved={() => void refetch()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Catalog Item"
        description={`Move "${deleteTarget?.name ?? ""}" (${deleteTarget?.sku ?? ""}) to the Recycle Bin?`}
        confirmLabel="Move to Recycle Bin"
        destructive
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
