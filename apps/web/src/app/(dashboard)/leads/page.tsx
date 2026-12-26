"use client";

import { ApolloError } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownToLine, ArrowUpFromLine, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ScoreBreakdownPopover } from "../../../components/scoring/score-breakdown-popover";
import { SavedViewsBar, type SavedViewItem } from "../../../components/crm/saved-views-bar";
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
  SlideOverDrawer,
  SkeletonTable,
  Textarea,
} from "../../../components/ui";
import {
  BulkTagMode,
  CsvImportResolution,
  CsvImportRowStatus,
  LeadDedupPolicy,
  LeadSource,
  LeadStatus,
  SavedViewEntityType,
  useBulkAssignLeadsMutation,
  useBulkSoftDeleteLeadsMutation,
  useBulkTagLeadsMutation,
  useCheckLeadDuplicateMutation,
  useCreateLeadMutation,
  useCsvImportJobQuery,
  useDeleteLeadMutation,
  useFindLeadDuplicatesLazyQuery,
  useLeadsQuery,
  useOrganizationUsersQuery,
  useUpdateLeadMutation,
} from "../../../graphql/generated";
import type { LeadsQuery } from "../../../graphql/generated";
import { getAccessToken } from "../../../lib/auth-session";
import { publicEnv } from "../../../lib/env";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

const leadSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  companyName: z.string().trim().max(160),
  email: z.union([z.string().trim().email("Enter a valid email address"), z.literal("")]),
  phone: z.string().trim().max(64, "Phone number is too long"),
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

type LeadFormValues = z.infer<typeof leadSchema>;
type LeadRow = LeadsQuery["leads"]["items"][number];

const emptyValues: LeadFormValues = {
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

type BulkResult = {
  total: number;
  succeeded: number;
  failed: number;
  items: Array<{ leadId: string; success: boolean; error?: string | null }>;
};

type InspectResult = {
  storageKey: string;
  headers: string[];
  sampleRows: Record<string, string>[];
};
type ParseResult = { jobId: string; totalRows: number; readyRows: number; failedRows: number };
type ImportLimits = { maxBytes: number; maxRows: number };
type CommitResult = {
  jobId: string;
  status: string;
  totalRows: number;
  processedRows: number;
  createdRows: number;
  skippedRows: number;
  mergedRows: number;
  failedRows: number;
  errorReportStorageKey: string | null;
};

function leadName(lead: Pick<LeadRow, "firstName" | "lastName">) {
  return `${lead.firstName} ${lead.lastName}`;
}

function isConflictError(err: unknown): boolean {
  if (err instanceof ApolloError) {
    return err.graphQLErrors.some((gqlErr) => {
      const code = gqlErr.extensions?.code;
      return code === "CONFLICT" || code === "VERSION_CONFLICT";
    });
  }
  return err instanceof Error && /409|conflict/i.test(err.message);
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(bytes % (1024 * 1024) === 0 ? 0 : 1)} MB`;
  }
  return `${Math.ceil(bytes / 1024)} KB`;
}

function downloadResponse(response: Response, filename: string) {
  void response.blob().then((blob) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

async function csvFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-BizPilot-Client", "web");
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, `Request failed with status ${response.status}`),
    );
  }
  return (await response.json()) as T;
}

function parsePositiveInt(value: string | null, fallback: number, max = 100): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(max, Math.trunc(parsed));
}

export default function LeadsPage() {
  return (
    <Suspense fallback={<SkeletonTable rows={6} columns={7} />}>
      <LeadsPageContent />
    </Suspense>
  );
}

function LeadsPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const role = user?.role;
  const canRead = role ? hasPermission(role, Permission.LEADS_READ) : false;
  const canWrite = role ? hasPermission(role, Permission.LEADS_WRITE) : false;
  const canDelete = role ? hasPermission(role, Permission.LEADS_DELETE) : false;
  const canImport = role ? hasPermission(role, Permission.LEADS_IMPORT) && canWrite : false;
  const canExport = role ? hasPermission(role, Permission.LEADS_EXPORT) : false;
  const canReassign = role ? hasPermission(role, Permission.LEADS_REASSIGN) : false;

  const [search, setSearch] = useState(params.get("search") ?? "");
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "">(
    (params.get("status") as LeadStatus | null) ?? "",
  );
  const [sourceFilter, setSourceFilter] = useState<LeadSource | "">(
    (params.get("source") as LeadSource | null) ?? "",
  );
  const [ownerFilter, setOwnerFilter] = useState(params.get("ownerId") ?? "");
  const [createdAfter, setCreatedAfter] = useState(params.get("createdAfter") ?? "");
  const [createdBefore, setCreatedBefore] = useState(params.get("createdBefore") ?? "");
  const [minScore, setMinScore] = useState(params.get("minScore") ?? "");
  const [maxScore, setMaxScore] = useState(params.get("maxScore") ?? "");
  const [page, setPage] = useState(() => parsePositiveInt(params.get("page"), 1, 100_000));
  const [pageSize, setPageSize] = useState(() => parsePositiveInt(params.get("pageSize"), 20, 100));
  const [selected, setSelected] = useState<string[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeadRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeadRow | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignOwnerId, setAssignOwnerId] = useState("");
  const [tagOpen, setTagOpen] = useState(false);
  const [tagText, setTagText] = useState("");
  const [tagMode, setTagMode] = useState<BulkTagMode>(BulkTagMode.Add);
  const [deleteSelectedOpen, setDeleteSelectedOpen] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importStep, setImportStep] = useState(1);
  const [importLimits, setImportLimits] = useState<ImportLimits | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [inspect, setInspect] = useState<InspectResult | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [jobStatusFilter, setJobStatusFilter] = useState<CsvImportRowStatus | "">("");
  const [jobPage, setJobPage] = useState(1);
  const [defaultDuplicateResolution, setDefaultDuplicateResolution] = useState<"SKIP" | "MERGE">(
    "SKIP",
  );
  const [commitSummary, setCommitSummary] = useState<CommitResult | null>(null);
  const [rowResolutions, setRowResolutions] = useState<Record<number, CsvImportResolution>>({});
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const next = new URLSearchParams();
    if (search.trim()) next.set("search", search.trim());
    if (statusFilter) next.set("status", statusFilter);
    if (sourceFilter) next.set("source", sourceFilter);
    if (ownerFilter) next.set("ownerId", ownerFilter);
    if (createdAfter) next.set("createdAfter", createdAfter);
    if (createdBefore) next.set("createdBefore", createdBefore);
    if (minScore) next.set("minScore", minScore);
    if (maxScore) next.set("maxScore", maxScore);
    if (page > 1) next.set("page", String(page));
    if (pageSize !== 20) next.set("pageSize", String(pageSize));
    const nextQuery = next.toString();
    if (nextQuery !== params.toString()) {
      router.replace(nextQuery ? `/leads?${nextQuery}` : "/leads");
    }
  }, [
    search,
    statusFilter,
    sourceFilter,
    ownerFilter,
    createdAfter,
    createdBefore,
    minScore,
    maxScore,
    page,
    pageSize,
    params,
    router,
  ]);

  useEffect(() => {
    if (!importOpen || !canImport || importLimits) return;
    let active = true;
    void csvFetch<ImportLimits>("/api/v1/leads/import/config")
      .then((limits) => {
        if (active) setImportLimits(limits);
      })
      .catch(() => {
        // Server still enforces authoritative env limits on upload.
      });
    return () => {
      active = false;
    };
  }, [importOpen, canImport, importLimits]);

  const filter = {
    search: search.trim() || undefined,
    status: statusFilter || undefined,
    source: sourceFilter || undefined,
    ownerId: ownerFilter || undefined,
    createdAfter: createdAfter
      ? new Date(`${createdAfter}T00:00:00.000Z`).toISOString()
      : undefined,
    createdBefore: createdBefore
      ? new Date(`${createdBefore}T23:59:59.999Z`).toISOString()
      : undefined,
    minScore: minScore === "" ? undefined : Number(minScore),
    maxScore: maxScore === "" ? undefined : Number(maxScore),
  };

  const { data, loading, error, refetch } = useLeadsQuery({
    variables: { filter, pagination: { page, pageSize } },
    skip: !canRead,
  });
  const { data: usersData } = useOrganizationUsersQuery({
    variables: { pagination: { page: 1, pageSize: 100 } },
  });
  const [createLead, { loading: creating }] = useCreateLeadMutation();
  const [updateLead, { loading: updating }] = useUpdateLeadMutation();
  const [deleteLead, { loading: deleting }] = useDeleteLeadMutation();
  const [checkDuplicate] = useCheckLeadDuplicateMutation();
  const [findLeadDuplicates] = useFindLeadDuplicatesLazyQuery({ fetchPolicy: "no-cache" });
  const [bulkAssign] = useBulkAssignLeadsMutation();
  const [bulkTag] = useBulkTagLeadsMutation();
  const [bulkDelete] = useBulkSoftDeleteLeadsMutation();

  const form = useForm<LeadFormValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: emptyValues,
  });

  const rows = data?.leads.items ?? [];
  const pageInfo = data?.leads;
  const users = usersData?.organizationUsers.items ?? [];

  useEffect(() => {
    if (pageInfo && pageInfo.totalPages > 0 && page > pageInfo.totalPages) {
      setPage(pageInfo.totalPages);
    }
  }, [pageInfo, page]);

  const openCreate = () => {
    setEditing(null);
    setDuplicateWarning("");
    form.reset(emptyValues);
    setFormOpen(true);
  };
  const openEdit = (lead: LeadRow) => {
    setEditing(lead);
    setDuplicateWarning("");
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

  const findCrossEntityDuplicates = async (email: string, phone: string): Promise<string> => {
    if (!email && !phone) {
      setDuplicateWarning("");
      return "";
    }
    try {
      const result = await findLeadDuplicates({
        variables: { email: email || undefined, phone: phone || undefined },
      });
      const matches = result.data?.findLeadDuplicates ?? [];
      const warning = matches.length
        ? `Possible duplicate: ${matches
            .map(
              (match) =>
                `${match.entityType.toLowerCase()} ${match.entityId.slice(0, 8)}… (${match.matchType})`,
            )
            .join(", ")}`
        : "";
      setDuplicateWarning(warning);
      return warning;
    } catch {
      setDuplicateWarning("");
      return "";
    }
  };

  const submitLead = async (values: LeadFormValues) => {
    const optional = {
      companyName: values.companyName || null,
      email: values.email || null,
      phone: values.phone || null,
      estimatedValue: values.estimatedValue || null,
      notes: values.notes || null,
    };
    try {
      if (editing) {
        await updateLead({
          variables: {
            id: editing.id,
            input: { ...values, ...optional, version: editing.version },
          },
          refetchQueries: ["Leads", "LeadById"],
        });
        showToast({ title: "Lead updated", variant: "success" });
      } else {
        await createLead({
          variables: { input: { ...values, ...optional, dedupPolicy: LeadDedupPolicy.Skip } },
          refetchQueries: ["Leads"],
        });
        showToast({ title: "Lead created", variant: "success" });
      }
      setFormOpen(false);
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Unable to save lead";
      const conflict = isConflictError(submitError);
      showToast({
        title: conflict ? "Duplicate or conflicting lead" : "Unable to save lead",
        description: conflict
          ? "Review the duplicate warning and adjust the lead details."
          : message,
        variant: "error",
      });
    }
  };

  const handleDuplicateCheck = async () => {
    const email = form.getValues("email").trim();
    const phone = form.getValues("phone").trim();
    const warning = await findCrossEntityDuplicates(email, phone);
    if (!warning && (email || phone)) {
      try {
        const res = await checkDuplicate({
          variables: { email: email || undefined, phone: phone || undefined },
        });
        const match = res.data?.checkLeadDuplicate;
        if (match) {
          setDuplicateWarning(
            `Possible duplicate: lead ${match.leadId.slice(0, 8)}… (${match.matchType})`,
          );
        }
      } catch {
        // Non-blocking duplicate lookup failure.
      }
    }
  };

  const handleExport = async () => {
    const query = new URLSearchParams();
    if (filter.status) query.set("status", filter.status);
    if (filter.source) query.set("source", filter.source);
    if (filter.ownerId) query.set("ownerId", filter.ownerId);
    if (filter.search) query.set("search", filter.search);
    if (filter.createdAfter) query.set("createdAfter", filter.createdAfter);
    if (filter.createdBefore) query.set("createdBefore", filter.createdBefore);
    if (filter.minScore !== undefined) query.set("minScore", String(filter.minScore));
    if (filter.maxScore !== undefined) query.set("maxScore", String(filter.maxScore));
    try {
      const token = getAccessToken();
      const response = await fetch(
        `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/leads/export${query.size ? `?${query}` : ""}`,
        {
          credentials: "include",
          headers: {
            "X-BizPilot-Client": "web",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );
      if (!response.ok) {
        throw new Error(await readErrorMessage(response, "CSV export failed"));
      }
      downloadResponse(response, "leads.csv");
    } catch (exportError) {
      showToast({
        title: "CSV export failed",
        description: exportError instanceof Error ? exportError.message : undefined,
        variant: "error",
      });
    }
  };

  const inspectImport = async () => {
    if (!importFile) return;
    if (importLimits && importFile.size > importLimits.maxBytes) {
      showToast({
        title: `CSV exceeds the ${formatBytes(importLimits.maxBytes)} limit`,
        variant: "error",
      });
      return;
    }
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", importFile);
      const token = getAccessToken();
      const headers = new Headers({ "X-BizPilot-Client": "web" });
      if (token) headers.set("Authorization", `Bearer ${token}`);
      const response = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/leads/import/inspect`, {
        method: "POST",
        credentials: "include",
        headers,
        body: formData,
      });
      if (!response.ok) {
        throw new Error(await readErrorMessage(response, "CSV inspection failed"));
      }
      const result = (await response.json()) as InspectResult;
      setInspect(result);
      const initialMapping: Record<string, string> = {};
      result.headers.forEach((header) => {
        const normalized = header.toLowerCase().replace(/[^a-z]/g, "");
        const field = normalized.includes("firstname")
          ? "firstName"
          : normalized.includes("lastname")
            ? "lastName"
            : normalized.includes("jobtitle") || normalized === "title"
              ? "jobTitle"
              : normalized.includes("company")
                ? "companyName"
                : normalized === "email"
                  ? "email"
                  : normalized.includes("phone")
                    ? "phone"
                    : normalized === "status"
                      ? "status"
                      : normalized === "source"
                        ? "source"
                        : normalized === "score"
                          ? "score"
                          : normalized.includes("value")
                            ? "estimatedValue"
                            : normalized === "notes"
                              ? "notes"
                              : "";
        initialMapping[header] = field;
      });
      setMapping(initialMapping);
      setImportStep(2);
    } catch (importError) {
      showToast({
        title: "CSV inspection failed",
        description: importError instanceof Error ? importError.message : undefined,
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  };

  const parseImport = async () => {
    if (!inspect) return;
    setImporting(true);
    try {
      const result = await csvFetch<ParseResult>("/api/v1/leads/import/parse", {
        method: "POST",
        body: JSON.stringify({
          storageKey: inspect.storageKey,
          originalFilename: importFile?.name,
          columnMapping: Object.fromEntries(
            Object.entries(mapping)
              .filter(([, target]) => Boolean(target))
              .map(([header, target]) => [target, header]),
          ),
        }),
        headers: { "Content-Type": "application/json" },
      });
      setParseResult(result);
      setJobStatusFilter("");
      setJobPage(1);
      setDefaultDuplicateResolution("SKIP");
      setRowResolutions({});
      setImportStep(3);
    } catch (parseError) {
      showToast({
        title: "CSV parsing failed",
        description: parseError instanceof Error ? parseError.message : undefined,
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  };

  const { data: jobData, loading: jobLoading } = useCsvImportJobQuery({
    variables: {
      jobId: parseResult?.jobId ?? "",
      statusFilter: jobStatusFilter || undefined,
      page: jobPage,
      pageSize: 25,
    },
    skip: !parseResult,
    fetchPolicy: "network-only",
  });

  const commitImport = async () => {
    if (!parseResult) return;
    setImporting(true);
    try {
      const resolutionMap = new Map<number, CsvImportResolution>();
      for (const [rowNum, resolution] of Object.entries(rowResolutions)) {
        resolutionMap.set(Number(rowNum), resolution);
      }
      for (const row of jobData?.csvImportJob.rows ?? []) {
        if (row.status === CsvImportRowStatus.Invalid) continue;
        if (!resolutionMap.has(row.rowNumber)) {
          resolutionMap.set(
            row.rowNumber,
            row.matchType === "NONE"
              ? (row.resolution ?? CsvImportResolution.Insert)
              : defaultDuplicateResolution === "MERGE"
                ? CsvImportResolution.Merge
                : (row.resolution ?? CsvImportResolution.Skip),
          );
        }
      }
      const resolutions = Array.from(resolutionMap.entries()).map(([rowNumber, resolution]) => ({
        rowNumber,
        resolution,
      }));
      const result = await csvFetch<CommitResult>(
        `/api/v1/leads/import/${parseResult.jobId}/commit`,
        {
          method: "POST",
          body: JSON.stringify({
            defaultDuplicateResolution,
            resolutions,
          }),
          headers: { "Content-Type": "application/json" },
        },
      );
      setCommitSummary(result);
      setImportStep(4);
      await refetch();
    } catch (commitError) {
      showToast({
        title: "CSV commit failed",
        description: commitError instanceof Error ? commitError.message : undefined,
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  };

  const downloadErrorReport = async () => {
    if (!parseResult) return;
    try {
      const token = getAccessToken();
      const response = await fetch(
        `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1/leads/import/${parseResult.jobId}/errors`,
        {
          credentials: "include",
          headers: {
            "X-BizPilot-Client": "web",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );
      if (!response.ok) {
        throw new Error(await readErrorMessage(response, "Error report download failed"));
      }
      downloadResponse(response, `lead-import-${parseResult.jobId}-errors.csv`);
    } catch (downloadError) {
      showToast({
        title: "Error report unavailable",
        description: downloadError instanceof Error ? downloadError.message : undefined,
        variant: "error",
      });
    }
  };

  const showBulkSummary = (title: string, result?: BulkResult | null) => {
    if (!result) return;
    showToast({
      title,
      description: `${result.succeeded} succeeded, ${result.failed} failed`,
      variant: result.failed ? "error" : "success",
    });
  };

  const handleAssign = async () => {
    if (!assignOwnerId) return;
    try {
      const result = await bulkAssign({
        variables: { input: { leadIds: selected, ownerId: assignOwnerId } },
        refetchQueries: ["Leads"],
      });
      showBulkSummary("Bulk assign complete", result.data?.bulkAssignLeads);
      setAssignOpen(false);
    } catch (actionError) {
      showToast({
        title: "Bulk assign failed",
        description: actionError instanceof Error ? actionError.message : undefined,
        variant: "error",
      });
    }
  };

  const handleTags = async () => {
    const tags = tagText
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (!tags.length) return;
    try {
      const result = await bulkTag({
        variables: { input: { leadIds: selected, tags, mode: tagMode } },
        refetchQueries: ["Leads"],
      });
      showBulkSummary("Bulk tagging complete", result.data?.bulkTagLeads);
      setTagOpen(false);
      setTagText("");
    } catch (actionError) {
      showToast({
        title: "Bulk tagging failed",
        description: actionError instanceof Error ? actionError.message : undefined,
        variant: "error",
      });
    }
  };

  const handleBulkDelete = async () => {
    try {
      const result = await bulkDelete({
        variables: { input: { leadIds: selected } },
        refetchQueries: ["Leads"],
      });
      showBulkSummary("Bulk soft delete complete", result.data?.bulkSoftDeleteLeads);
      setSelected([]);
      setDeleteSelectedOpen(false);
    } catch (actionError) {
      showToast({
        title: "Bulk soft delete failed",
        description: actionError instanceof Error ? actionError.message : undefined,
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
  if (loading && !data) return <SkeletonTable rows={6} columns={7} />;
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
          <SavedViewsBar
            entityType={SavedViewEntityType.Lead}
            currentSearch={search}
            onApplyView={(view: SavedViewItem | null) => {
              const rawFilters = view?.filtersJson as Record<string, unknown> | undefined;
              if (rawFilters && typeof rawFilters.search === "string") {
                setSearch(rawFilters.search);
              } else if (!view) {
                setSearch("");
              }
              if (rawFilters && typeof rawFilters.status === "string") {
                setStatusFilter(rawFilters.status as LeadStatus);
              } else if (!view) {
                setStatusFilter("");
              }
              setPage(1);
            }}
          />
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                aria-label="Search leads"
                placeholder="Search leads…"
                className="pl-9"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <SelectField
              aria-label="Filter status"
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
              aria-label="Filter source"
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
            <SelectField
              aria-label="Filter owner"
              value={ownerFilter}
              onChange={(event) => {
                setOwnerFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All owners</option>
              {users.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.fullName}
                </option>
              ))}
            </SelectField>
            <Input
              type="date"
              aria-label="Created after"
              value={createdAfter}
              onChange={(event) => {
                setCreatedAfter(event.target.value);
                setPage(1);
              }}
            />
            <Input
              type="date"
              aria-label="Created before"
              value={createdBefore}
              onChange={(event) => {
                setCreatedBefore(event.target.value);
                setPage(1);
              }}
            />
            <Input
              type="number"
              min={0}
              max={100}
              aria-label="Minimum score"
              placeholder="Min score"
              value={minScore}
              onChange={(event) => {
                setMinScore(event.target.value);
                setPage(1);
              }}
            />
            <Input
              type="number"
              min={0}
              max={100}
              aria-label="Maximum score"
              placeholder="Max score"
              value={maxScore}
              onChange={(event) => {
                setMaxScore(event.target.value);
                setPage(1);
              }}
            />
          </div>

          {selected.length ? (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/20 bg-primary/5 p-3">
              <span className="mr-2 text-sm font-medium">{selected.length} selected</span>
              {canReassign ? (
                <Button size="sm" variant="secondary" onClick={() => setAssignOpen(true)}>
                  Bulk assign
                </Button>
              ) : null}
              {canWrite ? (
                <Button size="sm" variant="secondary" onClick={() => setTagOpen(true)}>
                  Bulk tag
                </Button>
              ) : null}
              {canDelete ? (
                <Button size="sm" variant="destructive" onClick={() => setDeleteSelectedOpen(true)}>
                  Bulk soft delete
                </Button>
              ) : null}
            </div>
          ) : null}

          {rows.length === 0 ? (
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
                    <th className="w-10 px-4 py-2.5">
                      <input
                        type="checkbox"
                        aria-label="Select all leads"
                        checked={rows.every((lead) => selected.includes(lead.id))}
                        onChange={(event) =>
                          setSelected(
                            event.target.checked
                              ? Array.from(new Set([...selected, ...rows.map((lead) => lead.id)]))
                              : selected.filter((id) => !rows.some((lead) => lead.id === id)),
                          )
                        }
                      />
                    </th>
                    <th className="px-4 py-2.5">Lead</th>
                    <th className="px-4 py-2.5">Company</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Source</th>
                    <th className="px-4 py-2.5">Score</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((lead) => (
                    <tr key={lead.id}>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${leadName(lead)}`}
                          checked={selected.includes(lead.id)}
                          onChange={(event) =>
                            setSelected((current) =>
                              event.target.checked
                                ? [...current, lead.id]
                                : current.filter((id) => id !== lead.id),
                            )
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          className="font-medium text-primary hover:underline"
                          href={`/leads/${lead.id}`}
                        >
                          {leadName(lead)}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {lead.email ?? lead.phone ?? "No contact details"}
                        </div>
                        {lead.tags.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {lead.tags.slice(0, 3).map((tag) => (
                              <Badge key={tag} variant="neutral">
                                {tag}
                              </Badge>
                            ))}
                            {lead.tags.length > 3 ? (
                              <span className="text-xs text-muted-foreground">
                                +{lead.tags.length - 3}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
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
                      <td className="px-4 py-3">
                        <ScoreBreakdownPopover
                          score={lead.score}
                          scoreTier={lead.scoreTier}
                          scoreBreakdownJson={lead.scoreBreakdownJson}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          {canWrite ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${leadName(lead)}`}
                              onClick={() => openEdit(lead)}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                          {canDelete ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${leadName(lead)}`}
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
          {pageInfo ? (
            <Pagination
              page={pageInfo.page}
              pageSize={pageInfo.pageSize}
              totalCount={pageInfo.totalCount}
              totalPages={pageInfo.totalPages}
              itemLabel="leads"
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
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? "Edit lead" : "Create lead"}
        description="Lead information is scoped to your workspace."
      >
        <form onSubmit={(event) => void form.handleSubmit(submitLead)(event)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput
              id="firstName"
              label="First name"
              error={form.formState.errors.firstName?.message}
              {...form.register("firstName")}
            />
            <FormInput
              id="lastName"
              label="Last name"
              error={form.formState.errors.lastName?.message}
              {...form.register("lastName")}
            />
            <FormInput id="companyName" label="Company" {...form.register("companyName")} />
            <FormInput
              id="email"
              label="Email"
              type="email"
              error={form.formState.errors.email?.message}
              {...form.register("email")}
            />
            <FormInput
              id="phone"
              label="Phone"
              placeholder="Local or +E.164 format"
              error={form.formState.errors.phone?.message}
              {...form.register("phone")}
            />
            <div className="space-y-1.5">
              <label htmlFor="status" className="text-sm font-medium">
                Status
              </label>
              <SelectField id="status" {...form.register("status")}>
                {Object.values(LeadStatus)
                  .filter((status) => status !== LeadStatus.Converted)
                  .map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="source" className="text-sm font-medium">
                Source
              </label>
              <SelectField id="source" {...form.register("source")}>
                {Object.values(LeadSource).map((source) => (
                  <option key={source} value={source}>
                    {source}
                  </option>
                ))}
              </SelectField>
            </div>
            <FormInput
              id="score"
              label="Score (0-100)"
              type="number"
              error={form.formState.errors.score?.message}
              {...form.register("score", { valueAsNumber: true })}
            />
            <FormInput
              id="estimatedValue"
              label="Estimated value"
              error={form.formState.errors.estimatedValue?.message}
              {...form.register("estimatedValue")}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="notes" className="text-sm font-medium">
              Notes
            </label>
            <Textarea id="notes" rows={3} {...form.register("notes")} />
          </div>
          {duplicateWarning ? (
            <div
              role="alert"
              className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
            >
              {duplicateWarning}
            </div>
          ) : null}
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="secondary" type="button" onClick={() => void handleDuplicateCheck()}>
              Check for duplicates
            </Button>
            <div className="flex gap-2">
              <Button variant="secondary" type="button" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating || updating}>
                {creating || updating ? "Saving…" : "Save lead"}
              </Button>
            </div>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete lead?"
        description={`"${deleteTarget ? leadName(deleteTarget) : ""}" will be soft-deleted.`}
        confirmLabel="Delete lead"
        destructive
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteLead({
            variables: { id: deleteTarget.id, version: deleteTarget.version },
            refetchQueries: ["Leads"],
          });
          setDeleteTarget(null);
        }}
      />
      <ModalDialog open={assignOpen} onOpenChange={setAssignOpen} title="Bulk assign">
        <div className="space-y-4">
          <SelectField
            aria-label="Owner"
            value={assignOwnerId}
            onChange={(event) => setAssignOwnerId(event.target.value)}
          >
            <option value="">Select owner</option>
            {users.map((item) => (
              <option key={item.id} value={item.id}>
                {item.fullName}
              </option>
            ))}
          </SelectField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!assignOwnerId} onClick={() => void handleAssign()}>
              Assign
            </Button>
          </div>
        </div>
      </ModalDialog>
      <ModalDialog open={tagOpen} onOpenChange={setTagOpen} title="Bulk tag">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="bulk-tag-mode" className="text-sm font-medium">
              Action
            </label>
            <SelectField
              id="bulk-tag-mode"
              value={tagMode}
              onChange={(event) => setTagMode(event.target.value as BulkTagMode)}
            >
              <option value={BulkTagMode.Add}>Add tags</option>
              <option value={BulkTagMode.Remove}>Remove tags</option>
            </SelectField>
          </div>
          <Input
            aria-label="Tags"
            placeholder="enterprise, high-priority"
            value={tagText}
            onChange={(event) => setTagText(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">Enter comma-separated values.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTagOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleTags()}>
              {tagMode === BulkTagMode.Add ? "Apply tags" : "Remove tags"}
            </Button>
          </div>
        </div>
      </ModalDialog>
      <ConfirmDialog
        open={deleteSelectedOpen}
        onOpenChange={setDeleteSelectedOpen}
        title="Soft delete selected leads?"
        description={`This will move ${selected.length} leads to the recycle bin.`}
        confirmLabel="Soft delete"
        destructive
        onConfirm={() => void handleBulkDelete()}
      />

      <SlideOverDrawer
        open={importOpen}
        onOpenChange={(open) => {
          setImportOpen(open);
          if (!open) {
            setImportStep(1);
            setImportFile(null);
            setInspect(null);
            setParseResult(null);
            setCommitSummary(null);
            setDefaultDuplicateResolution("SKIP");
            setRowResolutions({});
          }
        }}
        title="Import leads from CSV"
        description={`Step ${importStep} of 4`}
      >
        <div className="space-y-5">
          {importStep === 1 ? (
            <div className="space-y-4">
              <Input
                type="file"
                accept=".csv,text/csv"
                aria-label="Choose CSV file"
                onChange={(event) => setImportFile(event.target.files?.[0] ?? null)}
              />
              {importLimits ? (
                <p className="text-xs text-muted-foreground">
                  Maximum file size: {formatBytes(importLimits.maxBytes)} · Maximum rows:{" "}
                  {importLimits.maxRows.toLocaleString()}
                </p>
              ) : null}
              <div className="flex justify-end">
                <Button disabled={!importFile || importing} onClick={() => void inspectImport()}>
                  {importing ? "Inspecting…" : "Inspect CSV"}
                </Button>
              </div>
            </div>
          ) : null}
          {importStep === 2 && inspect ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Map each CSV column to a Lead field.</p>
              <div className="grid gap-3">
                {inspect.headers.map((header) => (
                  <div key={header} className="grid grid-cols-2 items-center gap-3">
                    <span className="text-sm">{header}</span>
                    <SelectField
                      aria-label={`Map ${header}`}
                      value={mapping[header] ?? ""}
                      onChange={(event) =>
                        setMapping((current) => ({ ...current, [header]: event.target.value }))
                      }
                    >
                      <option value="">Ignore</option>
                      {[
                        "firstName",
                        "lastName",
                        "jobTitle",
                        "companyName",
                        "email",
                        "phone",
                        "status",
                        "source",
                        "score",
                        "estimatedValue",
                        "notes",
                      ].map((field) => (
                        <option key={field} value={field}>
                          {field}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                ))}
              </div>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr>
                      {inspect.headers.map((header) => (
                        <th key={header} className="px-2 py-2 text-left">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {inspect.sampleRows.map((row, index) => (
                      <tr key={index}>
                        {inspect.headers.map((header) => (
                          <td key={header} className="max-w-40 truncate px-2 py-2">
                            {row[header]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-between">
                <Button variant="secondary" onClick={() => setImportStep(1)}>
                  Back
                </Button>
                <Button disabled={importing} onClick={() => void parseImport()}>
                  {importing ? "Parsing…" : "Parse CSV"}
                </Button>
              </div>
            </div>
          ) : null}
          {importStep === 3 && parseResult ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-sm">
                {(
                  [
                    ["Total rows", parseResult.totalRows],
                    ["Ready rows", parseResult.readyRows],
                    ["Invalid / duplicate", parseResult.failedRows],
                  ] as const
                ).map(([label, count]) => (
                  <div key={label} className="rounded-md border border-border p-3">
                    <div className="text-xs text-muted-foreground">{label}</div>
                    <div className="font-semibold tabular-nums">{count}</div>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="csv-status-filter" className="text-xs font-medium">
                    Filter staged rows
                  </label>
                  <SelectField
                    id="csv-status-filter"
                    aria-label="Filter staged rows"
                    value={jobStatusFilter}
                    onChange={(event) => {
                      setJobStatusFilter(event.target.value as CsvImportRowStatus | "");
                      setJobPage(1);
                    }}
                  >
                    <option value="">All row statuses</option>
                    {Object.values(CsvImportRowStatus).map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </SelectField>
                </div>
                <div className="space-y-1">
                  <label htmlFor="csv-duplicate-default" className="text-xs font-medium">
                    Default action for matched duplicates
                  </label>
                  <SelectField
                    id="csv-duplicate-default"
                    value={defaultDuplicateResolution}
                    onChange={(event) =>
                      setDefaultDuplicateResolution(event.target.value as "SKIP" | "MERGE")
                    }
                  >
                    <option value="SKIP">Skip matched duplicates</option>
                    <option value="MERGE">Merge into existing records</option>
                  </SelectField>
                </div>
              </div>
              {jobLoading ? (
                <p className="text-sm text-muted-foreground">Loading staged rows…</p>
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 text-left">Row</th>
                        <th className="px-3 py-2 text-left">Status</th>
                        <th className="px-3 py-2 text-left">Match / Error</th>
                        <th className="px-3 py-2 text-left">Resolution</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(jobData?.csvImportJob.rows ?? []).map((row) => {
                        const isInvalid = row.status === CsvImportRowStatus.Invalid;
                        const matchLabel = row.errorMessage
                          ? row.errorMessage
                          : row.matchedLeadId
                            ? `Lead ${row.matchedLeadId.slice(0, 8)}… (${row.matchType})`
                            : row.matchedContactId
                              ? `Contact ${row.matchedContactId.slice(0, 8)}… (${row.matchType})`
                              : row.matchType;
                        return (
                          <tr key={row.rowNumber}>
                            <td className="px-3 py-2 tabular-nums">{row.rowNumber}</td>
                            <td className="px-3 py-2">
                              <Badge variant={isInvalid ? "warning" : "neutral"}>
                                {row.status}
                              </Badge>
                            </td>
                            <td className="max-w-48 break-words px-3 py-2 text-xs text-muted-foreground">
                              {matchLabel}
                            </td>
                            <td className="px-3 py-2">
                              <SelectField
                                data-import-row={row.rowNumber}
                                aria-label={`Resolution for row ${row.rowNumber}`}
                                disabled={isInvalid}
                                value={
                                  rowResolutions[row.rowNumber] ??
                                  (row.matchType === "NONE"
                                    ? (row.resolution ?? CsvImportResolution.Insert)
                                    : defaultDuplicateResolution === "MERGE"
                                      ? CsvImportResolution.Merge
                                      : (row.resolution ?? CsvImportResolution.Skip))
                                }
                                onChange={(event) =>
                                  setRowResolutions((current) => ({
                                    ...current,
                                    [row.rowNumber]: event.target.value as CsvImportResolution,
                                  }))
                                }
                              >
                                {Object.values(CsvImportResolution).map((resolution) => (
                                  <option key={resolution} value={resolution}>
                                    {resolution}
                                  </option>
                                ))}
                              </SelectField>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {jobData?.csvImportJob ? (
                <Pagination
                  page={jobData.csvImportJob.page}
                  pageSize={jobData.csvImportJob.pageSize}
                  totalCount={jobData.csvImportJob.totalRowCount}
                  totalPages={jobData.csvImportJob.totalPages}
                  itemLabel="staged rows"
                  loading={jobLoading}
                  onPageChange={setJobPage}
                />
              ) : null}
              <div className="flex justify-between">
                <Button variant="secondary" onClick={() => setImportStep(2)}>
                  Back
                </Button>
                <Button disabled={importing} onClick={() => void commitImport()}>
                  {importing ? "Committing…" : "Commit import"}
                </Button>
              </div>
            </div>
          ) : null}
          {importStep === 4 && commitSummary ? (
            <div className="space-y-4">
              <div
                role="status"
                className="rounded-md border border-border bg-muted/30 p-4 text-sm"
              >
                Status: <span className="font-medium">{commitSummary.status}</span>. Created{" "}
                <span className="tabular-nums font-medium">{commitSummary.createdRows}</span>,
                skipped{" "}
                <span className="tabular-nums font-medium">{commitSummary.skippedRows}</span>,
                merged <span className="tabular-nums font-medium">{commitSummary.mergedRows}</span>,
                failed <span className="tabular-nums font-medium">{commitSummary.failedRows}</span>.
              </div>
              {commitSummary.failedRows > 0 ? (
                <Button variant="secondary" onClick={() => void downloadErrorReport()}>
                  Download error report
                </Button>
              ) : null}
              <div className="flex justify-end">
                <Button onClick={() => setImportOpen(false)}>Close</Button>
              </div>
            </div>
          ) : null}
        </div>
      </SlideOverDrawer>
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
