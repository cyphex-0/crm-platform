"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useApolloClient } from "@apollo/client";
import { ArrowDownToLine, ArrowUpFromLine, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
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
  SelectField,
  SkeletonTable,
  Textarea,
} from "../../../components/ui";
import {
  LeadDedupPolicy,
  LeadSource,
  LeadStatus,
  useCheckLeadDuplicateMutation,
  useConvertLeadToDealMutation,
  useCreateLeadMutation,
  useDeleteLeadMutation,
  useLeadByIdQuery,
  useLeadsQuery,
  usePipelineStagesQuery,
  useUpdateLeadMutation,
} from "../../../graphql/generated";
import type { LeadsQuery } from "../../../graphql/generated";
import { getAccessToken } from "../../../lib/auth-session";
import { Permission, hasPermission } from "../../../lib/permissions";
import { publicEnv } from "../../../lib/env";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

const leadFormSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  companyName: z.string().trim().max(160),
  email: z.union([z.string().trim().email("Enter a valid email address"), z.literal("")]),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^\+[1-9]\d{7,14}$/.test(value),
      "Use an E.164 phone number",
    ),
  status: z.nativeEnum(LeadStatus),
  source: z.nativeEnum(LeadSource),
  score: z.number().int().min(0).max(100),
  estimatedValue: z
    .string()
    .refine(
      (value) => value === "" || /^\d+(\.\d{1,2})?$/.test(value),
      "Enter a non-negative amount",
    ),
  notes: z.string().max(50_000),
});

type LeadFormValues = z.infer<typeof leadFormSchema>;
type LeadRow = LeadsQuery["leads"]["items"][number];

const emptyLeadValues: LeadFormValues = {
  firstName: "",
  lastName: "",
  companyName: "",
  email: "",
  phone: "",
  status: LeadStatus.New,
  source: LeadSource.Other,
  score: 0,
  estimatedValue: "",
  notes: "",
};

function parseCsvPreview(source: string, maxRows: number): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length && records.length < maxRows; index += 1) {
    const character = source[index]!;
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ",") {
      record.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      record.push(cell);
      cell = "";
      if (record.some((value) => value.length > 0)) records.push(record);
      record = [];
    } else {
      cell += character;
    }
  }

  if (!quoted && records.length < maxRows && (record.length > 0 || cell.length > 0)) {
    record.push(cell);
    records.push(record);
  }
  return records;
}

function leadDisplayName(lead: Pick<LeadRow, "firstName" | "lastName">): string {
  return `${lead.firstName} ${lead.lastName}`;
}

export default function LeadsPage() {
  const client = useApolloClient();
  const { user } = useAuth();
  const { showToast } = useToast();
  const role = user?.role;
  const canRead = role ? hasPermission(role, Permission.LEADS_READ) : false;
  const canWrite = role ? hasPermission(role, Permission.LEADS_WRITE) : false;
  const canDelete = role ? hasPermission(role, Permission.LEADS_DELETE) : false;
  const canImport = role ? hasPermission(role, Permission.LEADS_IMPORT) && canWrite : false;
  const canExport = role ? hasPermission(role, Permission.LEADS_EXPORT) : false;
  const canConvert = role
    ? hasPermission(role, Permission.LEADS_CONVERT) && hasPermission(role, Permission.DEALS_WRITE)
    : false;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "">("");
  const [sourceFilter, setSourceFilter] = useState<LeadSource | "">("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeadRow | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [convertTarget, setConvertTarget] = useState<LeadRow | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [dedupPolicy, setDedupPolicy] = useState<LeadDedupPolicy>(LeadDedupPolicy.Skip);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    created: number;
    skipped: number;
    merged: number;
    failed: number;
  } | null>(null);
  const [conversionTitle, setConversionTitle] = useState("");
  const [conversionValue, setConversionValue] = useState("");
  const [conversionStageId, setConversionStageId] = useState("");
  const conversionInFlight = useRef(false);

  const { data, loading, error, refetch } = useLeadsQuery({
    variables: {
      filter: {
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        source: sourceFilter || undefined,
      },
      pagination: { page, pageSize: 20 },
    },
    skip: !canRead,
  });
  const { data: detailData, loading: detailLoading } = useLeadByIdQuery({
    variables: { id: detailId ?? "" },
    skip: !detailId,
  });
  const { data: stagesData } = usePipelineStagesQuery({
    variables: { includeInactive: false },
    skip: !canConvert,
  });

  const [createLead, { loading: creating }] = useCreateLeadMutation();
  const [updateLead, { loading: updating }] = useUpdateLeadMutation();
  const [deleteLead, { loading: deleting }] = useDeleteLeadMutation();
  const [checkDuplicate, { loading: checkingDuplicate }] = useCheckLeadDuplicateMutation();
  const [convertLead, { loading: converting }] = useConvertLeadToDealMutation();

  const form = useForm<LeadFormValues>({
    resolver: zodResolver(leadFormSchema),
    defaultValues: emptyLeadValues,
  });

  const rows = data?.leads.items ?? [];
  const pageInfo = data?.leads;

  const openCreate = () => {
    setEditingLead(null);
    form.reset(emptyLeadValues);
    setFormOpen(true);
  };

  const openEdit = (lead: LeadRow) => {
    setEditingLead(lead);
    form.reset({
      firstName: lead.firstName,
      lastName: lead.lastName,
      companyName: lead.companyName ?? "",
      email: lead.email ?? "",
      phone: lead.phone ?? "",
      status: lead.status,
      source: lead.source,
      score: lead.score,
      estimatedValue: lead.estimatedValue ?? "",
      notes: lead.notes ?? "",
    });
    setFormOpen(true);
  };

  const submitLead = async (values: LeadFormValues) => {
    const optionalValue = {
      companyName: values.companyName || null,
      email: values.email || null,
      phone: values.phone || null,
      estimatedValue: values.estimatedValue || null,
      notes: values.notes || null,
    };
    try {
      if (editingLead) {
        await updateLead({
          variables: {
            id: editingLead.id,
            input: { ...values, ...optionalValue, version: editingLead.version },
          },
          refetchQueries: ["Leads", "LeadById"],
        });
        showToast({ title: "Lead updated", variant: "success" });
      } else {
        const result = await createLead({
          variables: {
            input: {
              ...values,
              ...optionalValue,
              dedupPolicy: LeadDedupPolicy.Skip,
            },
          },
          refetchQueries: ["Leads"],
        });
        const action = result.data?.createLead.dedupAction;
        showToast({
          title: action === "CREATED" ? "Lead created" : `Lead ${action?.toLowerCase() ?? "saved"}`,
          variant: action === "CREATED" ? "success" : "info",
        });
      }
      setFormOpen(false);
    } catch (submitError) {
      showToast({
        title: "Unable to save lead",
        description: submitError instanceof Error ? submitError.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDuplicateCheck = async () => {
    const email = form.getValues("email").trim();
    const phone = form.getValues("phone").trim();
    if (!email && !phone) {
      showToast({ title: "Enter an email or phone first", variant: "info" });
      return;
    }
    try {
      const result = await checkDuplicate({
        variables: { email: email || undefined, phone: phone || undefined },
      });
      const match = result.data?.checkLeadDuplicate;
      showToast({
        title: match ? "Possible duplicate found" : "No duplicate found",
        description: match ? `Matching lead: ${match.leadId}` : undefined,
        variant: match ? "info" : "success",
      });
    } catch (checkError) {
      showToast({
        title: "Duplicate check failed",
        description: checkError instanceof Error ? checkError.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLead({
        variables: { id: deleteTarget.id, version: deleteTarget.version },
        refetchQueries: ["Leads"],
      });
      setDeleteTarget(null);
      showToast({ title: "Lead moved to recycle bin", variant: "success" });
    } catch (deleteError) {
      showToast({
        title: "Unable to delete lead",
        description: deleteError instanceof Error ? deleteError.message : undefined,
        variant: "error",
      });
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    setImportFile(null);
    setPreviewRows([]);
    setImportResult(null);
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast({ title: "CSV exceeds the 10 MB limit", variant: "error" });
      return;
    }
    if (!file.name.toLowerCase().endsWith(".csv")) {
      showToast({ title: "Choose a .csv file", variant: "error" });
      return;
    }
    try {
      const sample = await file.slice(0, 256 * 1024).text();
      setPreviewRows(parseCsvPreview(sample, 6));
      setImportFile(file);
    } catch (readError) {
      showToast({
        title: "Unable to preview CSV",
        description: readError instanceof Error ? readError.message : undefined,
        variant: "error",
      });
    }
  };

  const handleImport = async () => {
    if (!importFile) return;
    const payload = new FormData();
    payload.append("file", importFile);
    payload.append("dedupPolicy", dedupPolicy);
    setImporting(true);
    try {
      const token = getAccessToken();
      const response = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/leads/import`, {
        method: "POST",
        credentials: "include",
        headers: {
          "X-BizPilot-Client": "web",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: payload,
      });
      const result = (await response.json()) as {
        created?: number;
        skipped?: number;
        merged?: number;
        failed?: number;
        error?: { message?: string };
      };
      if (!response.ok) throw new Error(result.error?.message ?? "CSV import failed");
      setImportResult({
        created: result.created ?? 0,
        skipped: result.skipped ?? 0,
        merged: result.merged ?? 0,
        failed: result.failed ?? 0,
      });
      await refetch();
      showToast({ title: "CSV import finished", variant: "success" });
    } catch (importError) {
      showToast({
        title: "CSV import failed",
        description: importError instanceof Error ? importError.message : undefined,
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleExport = async () => {
    try {
      const token = getAccessToken();
      const response = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/leads/export`, {
        credentials: "include",
        headers: {
          "X-BizPilot-Client": "web",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!response.ok) {
        const payload = (await response.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message ?? "CSV export failed");
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "leads.csv";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch (exportError) {
      showToast({
        title: "CSV export failed",
        description: exportError instanceof Error ? exportError.message : undefined,
        variant: "error",
      });
    }
  };

  const openConvert = (lead: LeadRow) => {
    setConvertTarget(lead);
    setConversionStageId(stagesData?.pipelineStages[0]?.id ?? "");
    setConversionTitle(`${leadDisplayName(lead)} - Deal`.slice(0, 160));
    setConversionValue(lead.estimatedValue ?? "");
  };

  const handleConvert = async () => {
    if (!convertTarget || !conversionStageId || conversionInFlight.current) return;
    conversionInFlight.current = true;
    try {
      await convertLead({
        variables: {
          id: convertTarget.id,
          input: {
            stageId: conversionStageId,
            version: convertTarget.version,
            title: conversionTitle.trim() || undefined,
            value: conversionValue || undefined,
          },
        },
        fetchPolicy: "no-cache",
      });
    } catch (conversionError) {
      conversionInFlight.current = false;
      showToast({
        title: "Unable to convert lead",
        description: conversionError instanceof Error ? conversionError.message : undefined,
        variant: "error",
      });
      return;
    }

    conversionInFlight.current = false;
    setConvertTarget(null);
    showToast({ title: "Lead converted to deal", variant: "success" });
    try {
      await client.refetchQueries({ include: ["Leads", "LeadById", "Deals"] });
    } catch (refreshError) {
      showToast({
        title: "Lead converted, but the page could not be refreshed",
        description: refreshError instanceof Error ? refreshError.message : undefined,
        variant: "error",
      });
    }
  };

  if (!canRead) {
    return (
      <ErrorFallback
        title="Lead access unavailable"
        message="Your role does not have permission to view leads."
      />
    );
  }

  if (loading && !data) return <SkeletonTable rows={6} columns={6} />;
  if (error || !data) {
    return (
      <ErrorFallback
        title="Unable to load leads"
        message={error?.message ?? "Please retry."}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
          <p className="text-sm text-muted-foreground">Manage and qualify incoming prospects.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canImport ? (
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <ArrowUpFromLine className="h-4 w-4" aria-hidden="true" />
              Import CSV
            </Button>
          ) : null}
          {canExport ? (
            <Button variant="secondary" onClick={() => void handleExport()}>
              <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
              Export CSV
            </Button>
          ) : null}
          {canWrite ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New lead
            </Button>
          ) : null}
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Lead pipeline</CardTitle>
          <CardDescription>{pageInfo?.totalCount ?? 0} leads in this workspace</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[minmax(14rem,2fr)_1fr_1fr]">
            <div className="relative">
              <Search
                className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                aria-label="Search leads"
                placeholder="Search name, company, email, phone…"
                className="pl-9"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <SelectField
              aria-label="Filter leads by status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as LeadStatus | "");
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {Object.values(LeadStatus).map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </SelectField>
            <SelectField
              aria-label="Filter leads by source"
              value={sourceFilter}
              onChange={(event) => {
                setSourceFilter(event.target.value as LeadSource | "");
                setPage(1);
              }}
            >
              <option value="">All sources</option>
              {Object.values(LeadSource).map((source) => (
                <option key={source} value={source}>
                  {source.replaceAll("_", " ")}
                </option>
              ))}
            </SelectField>
          </div>

          {loading && !data ? (
            <SkeletonTable rows={5} columns={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No leads found"
              description="Try changing your filters or add your first lead."
              action={canWrite ? <Button onClick={openCreate}>Create a lead</Button> : undefined}
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Lead</th>
                    <th className="px-4 py-2.5 font-medium">Company</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Source</th>
                    <th className="px-4 py-2.5 font-medium">Score</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((lead) => (
                    <tr key={lead.id}>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          className="text-left font-medium text-primary hover:underline"
                          onClick={() => setDetailId(lead.id)}
                        >
                          {leadDisplayName(lead)}
                        </button>
                        <div className="text-xs text-muted-foreground">
                          {lead.email ?? lead.phone ?? "No contact details"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{lead.companyName ?? "—"}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={lead.status === LeadStatus.Qualified ? "success" : "neutral"}
                        >
                          {lead.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {lead.source.replaceAll("_", " ")}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{lead.score}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          {canWrite ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${leadDisplayName(lead)}`}
                              onClick={() => openEdit(lead)}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                          {canConvert &&
                          !lead.convertedAt &&
                          lead.status !== LeadStatus.Converted ? (
                            <Button variant="secondary" size="sm" onClick={() => openConvert(lead)}>
                              Convert
                            </Button>
                          ) : null}
                          {canDelete ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${leadDisplayName(lead)}`}
                              onClick={() => setDeleteTarget(lead)}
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

          {pageInfo && pageInfo.totalPages > 1 ? (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>
                Page {pageInfo.page} of {pageInfo.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pageInfo.totalPages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <ModalDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editingLead ? "Edit lead" : "Create lead"}
        description="Lead information is scoped to your current workspace."
      >
        <form onSubmit={(event) => void form.handleSubmit(submitLead)(event)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput
              id="lead-first-name"
              label="First name"
              error={form.formState.errors.firstName?.message}
              {...form.register("firstName")}
            />
            <FormInput
              id="lead-last-name"
              label="Last name"
              error={form.formState.errors.lastName?.message}
              {...form.register("lastName")}
            />
            <FormInput
              id="lead-company"
              label="Company"
              error={form.formState.errors.companyName?.message}
              {...form.register("companyName")}
            />
            <FormInput
              id="lead-email"
              label="Email"
              type="email"
              error={form.formState.errors.email?.message}
              {...form.register("email")}
            />
            <FormInput
              id="lead-phone"
              label="Phone (E.164)"
              error={form.formState.errors.phone?.message}
              {...form.register("phone")}
            />
            <div className="space-y-1.5">
              <label htmlFor="lead-status" className="text-sm font-medium">
                Status
              </label>
              <SelectField id="lead-status" {...form.register("status")}>
                {Object.values(LeadStatus).map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="lead-source" className="text-sm font-medium">
                Source
              </label>
              <SelectField id="lead-source" {...form.register("source")}>
                {Object.values(LeadSource).map((source) => (
                  <option key={source} value={source}>
                    {source.replaceAll("_", " ")}
                  </option>
                ))}
              </SelectField>
            </div>
            <FormInput
              id="lead-score"
              label="Score (0-100)"
              type="number"
              error={form.formState.errors.score?.message}
              {...form.register("score", { valueAsNumber: true })}
            />
            <FormInput
              id="lead-value"
              label="Estimated value"
              inputMode="decimal"
              error={form.formState.errors.estimatedValue?.message}
              {...form.register("estimatedValue")}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="lead-notes" className="text-sm font-medium">
              Notes
            </label>
            <Textarea id="lead-notes" rows={3} {...form.register("notes")} />
          </div>
          {!editingLead ? (
            <div className="flex justify-start">
              <Button
                variant="secondary"
                size="sm"
                type="button"
                disabled={checkingDuplicate}
                onClick={() => void handleDuplicateCheck()}
              >
                {checkingDuplicate ? "Checking…" : "Check for duplicates"}
              </Button>
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating || updating}>
              {creating || updating ? "Saving…" : "Save lead"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete lead?"
        description={`"${deleteTarget ? leadDisplayName(deleteTarget) : ""}" will be soft-deleted and can be restored from the recycle bin.`}
        confirmLabel="Delete lead"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />

      <ModalDialog
        open={Boolean(detailId)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        title="Lead details"
      >
        {detailLoading ? (
          <p className="text-sm text-muted-foreground">Loading lead…</p>
        ) : detailData?.lead ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <DetailItem
              label="Name"
              value={`${detailData.lead.firstName} ${detailData.lead.lastName}`}
            />
            <DetailItem label="Company" value={detailData.lead.companyName} />
            <DetailItem label="Email" value={detailData.lead.email} />
            <DetailItem label="Phone" value={detailData.lead.phone} />
            <DetailItem label="Status" value={detailData.lead.status} />
            <DetailItem label="Source" value={detailData.lead.source} />
            <DetailItem label="Notes" value={detailData.lead.notes} />
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Lead details are unavailable.</p>
        )}
      </ModalDialog>

      <ModalDialog
        open={importOpen}
        onOpenChange={(open) => {
          setImportOpen(open);
          if (!open) {
            setImportFile(null);
            setPreviewRows([]);
            setImportResult(null);
          }
        }}
        title="Import leads from CSV"
        description="Preview the file and choose how duplicate leads should be handled."
      >
        <div className="space-y-4">
          <Input
            type="file"
            accept=".csv,text/csv"
            aria-label="Choose CSV file"
            onChange={(event) => void handleImportFile(event.target.files?.[0])}
          />
          {importFile ? (
            <>
              <p className="text-xs text-muted-foreground">
                {importFile.name} · {(importFile.size / 1024).toFixed(1)} KB
              </p>
              {previewRows.length > 0 ? (
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/50">
                      <tr>
                        {previewRows[0]?.map((heading, index) => (
                          <th key={`${heading}-${index}`} className="px-2 py-2 font-medium">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {previewRows.slice(1).map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {previewRows[0]?.map((_, columnIndex) => (
                            <td key={columnIndex} className="max-w-40 truncate px-2 py-2">
                              {row[columnIndex] ?? ""}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No preview rows found.</p>
              )}
              <div className="space-y-1.5">
                <label htmlFor="lead-dedup-policy" className="text-sm font-medium">
                  Duplicate handling
                </label>
                <SelectField
                  id="lead-dedup-policy"
                  value={dedupPolicy}
                  onChange={(event) => setDedupPolicy(event.target.value as LeadDedupPolicy)}
                >
                  <option value={LeadDedupPolicy.Skip}>Skip duplicates</option>
                  <option value={LeadDedupPolicy.Merge}>Merge missing fields</option>
                  <option value={LeadDedupPolicy.Error}>Report duplicates as errors</option>
                </SelectField>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Select a CSV file up to 10 MB to preview.
            </p>
          )}
          {importResult ? (
            <div role="status" className="rounded-md border border-border bg-muted/30 p-3 text-sm">
              Imported: {importResult.created} created, {importResult.merged} merged,{" "}
              {importResult.skipped} skipped, {importResult.failed} failed.
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              Close
            </Button>
            <Button disabled={!importFile || importing} onClick={() => void handleImport()}>
              {importing ? "Importing…" : "Import CSV"}
            </Button>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={Boolean(convertTarget)}
        onOpenChange={(open) => {
          if (!open) setConvertTarget(null);
        }}
        title="Convert lead to deal"
        description="A company and contact will be created or linked from the lead where possible."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleConvert();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="conversion-stage" className="text-sm font-medium">
              Pipeline stage
            </label>
            <SelectField
              id="conversion-stage"
              value={conversionStageId}
              onChange={(event) => setConversionStageId(event.target.value)}
              required
            >
              <option value="">Select a stage</option>
              {stagesData?.pipelineStages.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.name}
                </option>
              ))}
            </SelectField>
          </div>
          <FormInput
            id="conversion-title"
            label="Deal title"
            value={conversionTitle}
            onChange={(event) => setConversionTitle(event.target.value)}
            maxLength={160}
          />
          <FormInput
            id="conversion-value"
            label="Deal value"
            value={conversionValue}
            onChange={(event) => setConversionValue(event.target.value)}
            inputMode="decimal"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConvertTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={converting || !conversionStageId}>
              {converting ? "Converting…" : "Convert to deal"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

function FormInput({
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

function DetailItem({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-medium">{value || "—"}</dd>
    </div>
  );
}
