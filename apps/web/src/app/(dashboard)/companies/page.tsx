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
  SkeletonTable,
  Textarea,
} from "../../../components/ui";
import {
  SavedViewEntityType,
  useCompaniesQuery,
  useCompanyByIdQuery,
  useCreateCompanyMutation,
  useSoftDeleteCompanyMutation,
  useUpdateCompanyMutation,
} from "../../../graphql/generated";
import { SavedViewsBar, type SavedViewItem } from "../../../components/crm/saved-views-bar";
import type { CompaniesQuery } from "../../../graphql/generated";
import { isSafeHttpUrl } from "@bizpilot/shared";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

const companySchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(160),
  website: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isSafeHttpUrl(value),
      "Enter a valid http or https URL without embedded credentials",
    ),
  industry: z.string().trim().max(100),
  phone: z.string().trim().max(32),
  address: z.string().trim().max(1000),
  notes: z.string().max(50_000),
});

type CompanyFormValues = z.infer<typeof companySchema>;
type CompanyRow = CompaniesQuery["companies"]["items"][number];

const emptyValues: CompanyFormValues = {
  name: "",
  website: "",
  industry: "",
  phone: "",
  address: "",
  notes: "",
};

function parsePositiveInt(value: string | null, fallback: number, max = 100): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(max, Math.trunc(parsed));
}

export default function CompaniesPage() {
  return (
    <Suspense fallback={<SkeletonTable rows={5} columns={4} />}>
      <CompaniesPageContent />
    </Suspense>
  );
}

function CompaniesPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const canRead = user ? hasPermission(user.role, Permission.COMPANIES_READ) : false;
  const canWrite = user ? hasPermission(user.role, Permission.COMPANIES_WRITE) : false;
  const canDelete = user ? hasPermission(user.role, Permission.COMPANIES_DELETE) : false;
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [page, setPage] = useState(() => parsePositiveInt(params.get("page"), 1, 100_000));
  const [pageSize, setPageSize] = useState(() => parsePositiveInt(params.get("pageSize"), 20, 100));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CompanyRow | null>(null);
  const [deleteErrorMsg, setDeleteErrorMsg] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    const next = new URLSearchParams();
    if (search.trim()) next.set("search", search.trim());
    if (page > 1) next.set("page", String(page));
    if (pageSize !== 20) next.set("pageSize", String(pageSize));
    const nextQuery = next.toString();
    if (nextQuery !== params.toString()) {
      router.replace(nextQuery ? `/companies?${nextQuery}` : "/companies");
    }
  }, [search, page, pageSize, params, router]);

  const { data, loading, error, refetch } = useCompaniesQuery({
    variables: {
      filter: { search: search.trim() || undefined },
      pagination: { page, pageSize },
    },
    skip: !canRead,
  });
  const { data: detailData, loading: detailLoading } = useCompanyByIdQuery({
    variables: { id: detailId ?? "" },
    skip: !detailId,
  });
  const [createCompany, { loading: creating }] = useCreateCompanyMutation();
  const [updateCompany, { loading: updating }] = useUpdateCompanyMutation();
  const [deleteCompany, { loading: deleting }] = useSoftDeleteCompanyMutation();
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: emptyValues,
  });

  const companies = data?.companies.items ?? [];
  const pageInfo = data?.companies;

  useEffect(() => {
    if (pageInfo && pageInfo.totalPages > 0 && page > pageInfo.totalPages) {
      setPage(pageInfo.totalPages);
    }
  }, [pageInfo, page]);

  const openCreate = () => {
    setEditing(null);
    form.reset(emptyValues);
    setModalOpen(true);
  };
  const openEdit = (company: CompanyRow) => {
    setEditing(company);
    form.reset({
      name: company.name,
      website: company.website ?? "",
      industry: company.industry ?? "",
      phone: company.phone ?? "",
      address: company.address ?? "",
      notes: company.notes ?? "",
    });
    setModalOpen(true);
  };

  const submit = async (values: CompanyFormValues) => {
    const optionalValues = {
      website: values.website || null,
      industry: values.industry || null,
      phone: values.phone || null,
      address: values.address || null,
      notes: values.notes || null,
    };
    try {
      if (editing) {
        await updateCompany({
          variables: {
            id: editing.id,
            input: { ...optionalValues, name: values.name, version: editing.version },
          },
          refetchQueries: ["Companies", "CompanyById"],
        });
        showToast({ title: "Company updated", variant: "success" });
      } else {
        await createCompany({
          variables: { input: { ...optionalValues, name: values.name } },
          refetchQueries: ["Companies"],
        });
        showToast({ title: "Company created", variant: "success" });
      }
      setModalOpen(false);
    } catch (submitError) {
      showToast({
        title: "Unable to save company",
        description: submitError instanceof Error ? submitError.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteErrorMsg(null);
    try {
      await deleteCompany({
        variables: { id: deleteTarget.id, version: deleteTarget.version },
        refetchQueries: ["Companies"],
      });
      setDeleteTarget(null);
      showToast({ title: "Company moved to recycle bin", variant: "success" });
    } catch (deleteError) {
      const msg = deleteError instanceof Error ? deleteError.message : "Unable to delete company";
      setDeleteErrorMsg(msg);
      setDeleteTarget(null);
      showToast({
        title: "Cannot delete company",
        description: msg,
        variant: "error",
      });
    }
  };

  const handleApplyView = (view: SavedViewItem | null) => {
    const nextSearch =
      view && typeof view.filtersJson?.search === "string" ? view.filtersJson.search : "";
    setSearch(nextSearch);
    setPage(1);
  };

  if (!canRead) {
    return (
      <ErrorFallback
        title="Company access unavailable"
        message="Your role cannot view companies."
      />
    );
  }
  if (loading && !data) return <SkeletonTable rows={5} columns={4} />;
  if (error || !data) {
    return (
      <ErrorFallback
        title="Unable to load companies"
        message={error?.message ?? "Please retry."}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Companies</h1>
          <p className="text-sm text-muted-foreground">Workspace accounts and organizations.</p>
        </div>
        {canWrite ? (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New company
          </Button>
        ) : null}
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Company directory</CardTitle>
          <CardDescription>{pageInfo?.totalCount ?? 0} companies</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {deleteErrorMsg ? (
            <div
              role="alert"
              className="rounded-md border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {deleteErrorMsg}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1 max-w-xl">
              <Search
                className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                aria-label="Search companies"
                placeholder="Search company name, industry, website…"
                className="pl-9"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <SavedViewsBar
              entityType={SavedViewEntityType.Company}
              currentSearch={search}
              onApplyView={handleApplyView}
            />
          </div>
          {companies.length === 0 ? (
            <EmptyState
              title="No companies found"
              description="Try another search or add your first company."
              action={canWrite ? <Button onClick={openCreate}>Create a company</Button> : undefined}
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Company</th>
                    <th className="px-4 py-2.5 font-medium">Industry</th>
                    <th className="px-4 py-2.5 font-medium">Website</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {companies.map((company) => (
                    <tr key={company.id}>
                      <td className="px-4 py-3">
                        <Link
                          href={`/companies/${company.id}`}
                          className="font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {company.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {company.phone ?? "No phone"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {company.industry ? <Badge>{company.industry}</Badge> : "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{company.website ?? "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          {canWrite ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${company.name}`}
                              onClick={() => openEdit(company)}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                          {canDelete ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${company.name}`}
                              onClick={() => setDeleteTarget(company)}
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
              itemLabel="companies"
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
        title={editing ? "Edit company" : "Create company"}
        description="Company details are restricted to this workspace."
      >
        <form onSubmit={(event) => void form.handleSubmit(submit)(event)} className="space-y-4">
          <CompanyInput
            id="company-name"
            label="Name"
            error={form.formState.errors.name?.message}
            {...form.register("name")}
          />
          <CompanyInput
            id="company-website"
            label="Website"
            type="url"
            error={form.formState.errors.website?.message}
            {...form.register("website")}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <CompanyInput
              id="company-industry"
              label="Industry"
              error={form.formState.errors.industry?.message}
              {...form.register("industry")}
            />
            <CompanyInput
              id="company-phone"
              label="Phone"
              error={form.formState.errors.phone?.message}
              {...form.register("phone")}
            />
          </div>
          <CompanyInput
            id="company-address"
            label="Address"
            error={form.formState.errors.address?.message}
            {...form.register("address")}
          />
          <div className="space-y-1.5">
            <label htmlFor="company-notes" className="text-sm font-medium">
              Notes
            </label>
            <Textarea id="company-notes" rows={3} {...form.register("notes")} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating || updating}>
              {creating || updating ? "Saving…" : "Save company"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete company?"
        description={`"${deleteTarget?.name ?? ""}" will be soft-deleted and can be restored from the recycle bin.`}
        confirmLabel="Delete company"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />

      <ModalDialog
        open={Boolean(detailId)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        title="Company details"
      >
        {detailLoading ? (
          <p className="text-sm text-muted-foreground">Loading company…</p>
        ) : detailData?.company ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <CompanyDetail label="Name" value={detailData.company.name} />
            <CompanyDetail label="Industry" value={detailData.company.industry} />
            <CompanyDetail label="Website" value={detailData.company.website} />
            <CompanyDetail label="Phone" value={detailData.company.phone} />
            <CompanyDetail label="Address" value={detailData.company.address} />
            <CompanyDetail label="Notes" value={detailData.company.notes} />
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Company details are unavailable.</p>
        )}
      </ModalDialog>
    </div>
  );
}

function CompanyInput({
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

function CompanyDetail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-medium">{value || "—"}</dd>
    </div>
  );
}
