"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorFallback,
  Input,
  ModalDialog,
  Pagination,
  SelectField,
  SkeletonTable,
} from "../../../components/ui";
import {
  DealStatus,
  useCreateDealMutation,
  useDealByIdQuery,
  useDealsQuery,
  useDeleteDealMutation,
  useOrganizationSettingsQuery,
  usePipelineStagesQuery,
  useUpdateDealMutation,
} from "../../../graphql/generated";
import type { DealsQuery } from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

const dealSchema = z.object({
  title: z.string().trim().min(1, "Deal title is required").max(160),
  value: z.string().regex(/^\d+(\.\d{1,2})?$/, "Enter a non-negative amount"),
  currency: z.string().trim().length(3, "Use a 3-letter currency code"),
  status: z.nativeEnum(DealStatus),
  stageId: z.string().uuid("Choose a pipeline stage"),
  expectedCloseDate: z.string(),
  companyId: z.union([z.string().uuid("Choose a valid company"), z.literal("")]),
  contactId: z.union([z.string().uuid("Choose a valid contact"), z.literal("")]),
});

type DealFormValues = z.infer<typeof dealSchema>;
type DealRow = DealsQuery["deals"]["items"][number];

const emptyValues: DealFormValues = {
  title: "",
  value: "0.00",
  currency: "",
  status: DealStatus.Open,
  stageId: "",
  expectedCloseDate: "",
  companyId: "",
  contactId: "",
};

function toLocalDateTime(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function parsePositiveInt(value: string | null, fallback: number, max = 100): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(max, Math.trunc(parsed));
}

export default function DealsPage() {
  return (
    <Suspense fallback={<SkeletonTable rows={5} columns={5} />}>
      <DealsPageContent />
    </Suspense>
  );
}

function DealsPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const canRead = user ? hasPermission(user.role, Permission.DEALS_READ) : false;
  const canWrite = user ? hasPermission(user.role, Permission.DEALS_WRITE) : false;
  const canDelete = user ? hasPermission(user.role, Permission.DEALS_DELETE) : false;
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [statusFilter, setStatusFilter] = useState<DealStatus | "">(
    (params.get("status") as DealStatus | null) ?? "",
  );
  const [page, setPage] = useState(() => parsePositiveInt(params.get("page"), 1, 100_000));
  const [pageSize, setPageSize] = useState(() => parsePositiveInt(params.get("pageSize"), 20, 100));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DealRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DealRow | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    const next = new URLSearchParams();
    if (search.trim()) next.set("search", search.trim());
    if (statusFilter) next.set("status", statusFilter);
    if (page > 1) next.set("page", String(page));
    if (pageSize !== 20) next.set("pageSize", String(pageSize));
    const nextQuery = next.toString();
    if (nextQuery !== params.toString()) {
      router.replace(nextQuery ? `/deals?${nextQuery}` : "/deals");
    }
  }, [search, statusFilter, page, pageSize, params, router]);

  const { data, loading, error, refetch } = useDealsQuery({
    variables: {
      filter: { search: search.trim() || undefined, status: statusFilter || undefined },
      pagination: { page, pageSize },
    },
    skip: !canRead,
  });
  const { data: stagesData } = usePipelineStagesQuery({
    variables: { includeInactive: false },
    skip: !canRead,
  });
  const { data: settingsData } = useOrganizationSettingsQuery({
    skip: !canRead,
  });
  const { data: detailData, loading: detailLoading } = useDealByIdQuery({
    variables: { id: detailId ?? "" },
    skip: !detailId,
  });
  const [createDeal, { loading: creating }] = useCreateDealMutation();
  const [updateDeal, { loading: updating }] = useUpdateDealMutation();
  const [deleteDeal, { loading: deleting }] = useDeleteDealMutation();
  const form = useForm<DealFormValues>({
    resolver: zodResolver(dealSchema),
    defaultValues: emptyValues,
  });

  const deals = data?.deals.items ?? [];
  const pageInfo = data?.deals;

  useEffect(() => {
    if (pageInfo && pageInfo.totalPages > 0 && page > pageInfo.totalPages) {
      setPage(pageInfo.totalPages);
    }
  }, [pageInfo, page]);
  const stageNames = new Map(
    (stagesData?.pipelineStages ?? []).map((stage) => [stage.id, stage.name]),
  );

  const openCreate = () => {
    setEditing(null);
    form.reset({
      ...emptyValues,
      currency: settingsData?.organizationSettings.defaultCurrency ?? "",
      stageId:
        stagesData?.pipelineStages.find((stage) => stage.isInitialQualified)?.id ??
        stagesData?.pipelineStages[0]?.id ??
        "",
    });
    setModalOpen(true);
  };
  const openEdit = (deal: DealRow) => {
    setEditing(deal);
    form.reset({
      title: deal.title,
      value: deal.value,
      currency: deal.currency,
      status: deal.status,
      stageId: deal.stageId,
      expectedCloseDate: toLocalDateTime(deal.expectedCloseDate ?? null),
      companyId: deal.companyId ?? "",
      contactId: deal.contactId ?? "",
    });
    setModalOpen(true);
  };

  const submit = async (values: DealFormValues) => {
    const optionalValues = {
      expectedCloseDate: values.expectedCloseDate
        ? new Date(values.expectedCloseDate).toISOString()
        : null,
      companyId: values.companyId || null,
      contactId: values.contactId || null,
    };
    try {
      if (editing) {
        await updateDeal({
          variables: {
            id: editing.id,
            input: {
              title: values.title,
              value: values.value,
              currency: values.currency.toUpperCase(),
              ...optionalValues,
              version: editing.version,
            },
          },
          refetchQueries: ["Deals", "DealById"],
        });
        showToast({ title: "Deal updated", variant: "success" });
      } else {
        await createDeal({
          variables: {
            input: {
              title: values.title,
              value: values.value,
              currency: values.currency.toUpperCase(),
              status: values.status,
              stageId: values.stageId,
              ...optionalValues,
            },
          },
          refetchQueries: ["Deals"],
        });
        showToast({ title: "Deal created", variant: "success" });
      }
      setModalOpen(false);
    } catch (submitError) {
      showToast({
        title: "Unable to save deal",
        description: submitError instanceof Error ? submitError.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDeal({
        variables: { id: deleteTarget.id, version: deleteTarget.version },
        refetchQueries: ["Deals"],
      });
      setDeleteTarget(null);
      showToast({ title: "Deal moved to recycle bin", variant: "success" });
    } catch (deleteError) {
      showToast({
        title: "Unable to delete deal",
        description: deleteError instanceof Error ? deleteError.message : undefined,
        variant: "error",
      });
    }
  };

  if (!canRead) {
    return <ErrorFallback title="Deal access unavailable" message="Your role cannot view deals." />;
  }
  if (loading && !data) return <SkeletonTable rows={5} columns={5} />;
  if (error || !data) {
    return (
      <ErrorFallback
        title="Unable to load deals"
        message={error?.message ?? "Please retry."}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Deals</h1>
          <p className="text-sm text-muted-foreground">
            Track value and progress through your pipeline.
          </p>
        </div>
        {canWrite ? (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New deal
          </Button>
        ) : null}
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Deal pipeline</CardTitle>
          <CardDescription>{pageInfo?.totalCount ?? 0} deals</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(14rem,2fr)_1fr]">
            <div className="relative">
              <Search
                className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                aria-label="Search deals"
                placeholder="Search deal titles…"
                className="pl-9"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <SelectField
              aria-label="Filter deals by status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as DealStatus | "");
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {Object.values(DealStatus).map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </SelectField>
          </div>
          {deals.length === 0 ? (
            <EmptyState
              title="No deals found"
              description="Try another search or add your first deal."
              action={canWrite ? <Button onClick={openCreate}>Create a deal</Button> : undefined}
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Deal</th>
                    <th className="px-4 py-2.5 font-medium">Stage</th>
                    <th className="px-4 py-2.5 font-medium">Value</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {deals.map((deal) => (
                    <tr key={deal.id}>
                      <td className="px-4 py-3">
                        <Link
                          href={`/deals/${deal.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {deal.title}
                        </Link>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>
                            {deal.expectedCloseDate
                              ? `Close ${new Date(deal.expectedCloseDate).toLocaleDateString()}`
                              : "No close date"}
                          </span>
                          <button
                            type="button"
                            className="underline-offset-2 hover:text-foreground hover:underline"
                            onClick={() => setDetailId(deal.id)}
                          >
                            Quick view
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {stageNames.get(deal.stageId) ?? deal.stageId.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {new Intl.NumberFormat(undefined, {
                          style: "currency",
                          currency: deal.currency,
                        }).format(Number(deal.value))}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            deal.status === DealStatus.Won
                              ? "success"
                              : deal.status === DealStatus.Lost
                                ? "destructive"
                                : "neutral"
                          }
                        >
                          {deal.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          {canWrite ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${deal.title}`}
                              onClick={() => openEdit(deal)}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                          {canDelete ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${deal.title}`}
                              onClick={() => setDeleteTarget(deal)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pageInfo ? (
            <Pagination
              page={pageInfo.page}
              pageSize={pageInfo.pageSize}
              totalCount={pageInfo.totalCount}
              totalPages={pageInfo.totalPages}
              itemLabel="deals"
              loading={loading}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
            />
          ) : null}
        </CardContent>
      </Card>

      <ModalDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? "Edit deal" : "Create deal"}
        description="Deals are validated against an active pipeline stage in this workspace."
      >
        <form onSubmit={(event) => void form.handleSubmit(submit)(event)} className="space-y-4">
          <DealInput
            id="deal-title"
            label="Title"
            error={form.formState.errors.title?.message}
            {...form.register("title")}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <DealInput
              id="deal-value"
              label="Value"
              inputMode="decimal"
              error={form.formState.errors.value?.message}
              {...form.register("value")}
            />
            <DealInput
              id="deal-currency"
              label="Currency"
              maxLength={3}
              error={form.formState.errors.currency?.message}
              {...form.register("currency")}
            />
            <div className="space-y-1.5">
              <label htmlFor="deal-stage" className="text-sm font-medium">
                Pipeline stage
              </label>
              <SelectField
                id="deal-stage"
                disabled={Boolean(editing)}
                {...form.register("stageId")}
              >
                <option value="">Select a stage</option>
                {(stagesData?.pipelineStages ?? []).map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.name}
                  </option>
                ))}
              </SelectField>
              {editing ? (
                <p className="text-xs text-muted-foreground">
                  Move stages from the Pipeline board or deal workspace to enforce Win/Loss rules.
                </p>
              ) : null}
              {form.formState.errors.stageId ? (
                <p className="text-xs text-destructive">{form.formState.errors.stageId.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="deal-status" className="text-sm font-medium">
                Status
              </label>
              <SelectField
                id="deal-status"
                disabled={Boolean(editing)}
                {...form.register("status")}
              >
                {Object.values(DealStatus).map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </SelectField>
            </div>
            <DealInput
              id="deal-close-date"
              label="Expected close date"
              type="datetime-local"
              error={form.formState.errors.expectedCloseDate?.message}
              {...form.register("expectedCloseDate")}
            />
            <DealInput
              id="deal-company-id"
              label="Company ID (optional)"
              error={form.formState.errors.companyId?.message}
              {...form.register("companyId")}
            />
            <DealInput
              id="deal-contact-id"
              label="Contact ID (optional)"
              error={form.formState.errors.contactId?.message}
              {...form.register("contactId")}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating || updating}>
              {creating || updating ? "Saving…" : "Save deal"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete deal?"
        description={`"${deleteTarget?.title ?? ""}" will be soft-deleted.`}
        confirmLabel="Delete deal"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />

      <ModalDialog
        open={Boolean(detailId)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        title="Deal details"
      >
        {detailLoading ? (
          <p className="text-sm text-muted-foreground">Loading deal…</p>
        ) : detailData?.deal ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <DealDetail label="Title" value={detailData.deal.title} />
            <DealDetail
              label="Value"
              value={`${detailData.deal.currency} ${detailData.deal.value}`}
            />
            <DealDetail label="Status" value={detailData.deal.status} />
            <DealDetail
              label="Stage"
              value={stageNames.get(detailData.deal.stageId) ?? detailData.deal.stageId}
            />
            <DealDetail label="Company ID" value={detailData.deal.companyId} />
            <DealDetail label="Contact ID" value={detailData.deal.contactId} />
            <DealDetail
              label="Expected close"
              value={
                detailData.deal.expectedCloseDate
                  ? new Date(detailData.deal.expectedCloseDate).toLocaleString()
                  : null
              }
            />
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Deal details are unavailable.</p>
        )}
      </ModalDialog>
    </div>
  );
}

function DealInput({
  id,
  label,
  error,
  ...props
}: React.ComponentProps<typeof Input> & { id: string; label: string; error?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input id={id} hasError={Boolean(error)} {...props} />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

function DealDetail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-medium">{value || "—"}</dd>
    </div>
  );
}
