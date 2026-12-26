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
  SavedViewEntityType,
  useCompaniesQuery,
  useContactByIdQuery,
  useContactsQuery,
  useCreateContactMutation,
  useSoftDeleteContactMutation,
  useUpdateContactMutation,
} from "../../../graphql/generated";
import { SavedViewsBar, type SavedViewItem } from "../../../components/crm/saved-views-bar";
import type { ContactsQuery } from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

const contactSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  email: z.union([z.string().trim().email("Enter a valid email address"), z.literal("")]),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^\+[1-9]\d{7,14}$/.test(value),
      "Use an E.164 phone number",
    ),
  jobTitle: z.string().trim().max(120),
  companyId: z.union([z.string().uuid("Choose a valid company"), z.literal("")]),
});

type ContactFormValues = z.infer<typeof contactSchema>;
type ContactRow = ContactsQuery["contacts"]["items"][number];

const emptyValues: ContactFormValues = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  jobTitle: "",
  companyId: "",
};

function parsePositiveInt(value: string | null, fallback: number, max = 100): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(max, Math.trunc(parsed));
}

export default function ContactsPage() {
  return (
    <Suspense fallback={<SkeletonTable rows={5} columns={4} />}>
      <ContactsPageContent />
    </Suspense>
  );
}

function ContactsPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const canRead = user ? hasPermission(user.role, Permission.CONTACTS_READ) : false;
  const canWrite = user ? hasPermission(user.role, Permission.CONTACTS_WRITE) : false;
  const canDelete = user ? hasPermission(user.role, Permission.CONTACTS_DELETE) : false;
  const canReadCompanies = user ? hasPermission(user.role, Permission.COMPANIES_READ) : false;
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [page, setPage] = useState(() => parsePositiveInt(params.get("page"), 1, 100_000));
  const [pageSize, setPageSize] = useState(() => parsePositiveInt(params.get("pageSize"), 20, 100));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContactRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactRow | null>(null);
  const [deleteErrorMsg, setDeleteErrorMsg] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    const next = new URLSearchParams();
    if (search.trim()) next.set("search", search.trim());
    if (page > 1) next.set("page", String(page));
    if (pageSize !== 20) next.set("pageSize", String(pageSize));
    const nextQuery = next.toString();
    if (nextQuery !== params.toString()) {
      router.replace(nextQuery ? `/contacts?${nextQuery}` : "/contacts");
    }
  }, [search, page, pageSize, params, router]);

  const { data, loading, error, refetch } = useContactsQuery({
    variables: {
      filter: { search: search.trim() || undefined },
      pagination: { page, pageSize },
    },
    skip: !canRead,
  });
  const { data: companyData } = useCompaniesQuery({
    variables: { pagination: { page: 1, pageSize: 100 } },
    skip: !canReadCompanies,
  });
  const { data: detailData, loading: detailLoading } = useContactByIdQuery({
    variables: { id: detailId ?? "" },
    skip: !detailId,
  });
  const [createContact, { loading: creating }] = useCreateContactMutation();
  const [updateContact, { loading: updating }] = useUpdateContactMutation();
  const [deleteContact, { loading: deleting }] = useSoftDeleteContactMutation();
  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: emptyValues,
  });

  const contacts = data?.contacts.items ?? [];
  const pageInfo = data?.contacts;

  useEffect(() => {
    if (pageInfo && pageInfo.totalPages > 0 && page > pageInfo.totalPages) {
      setPage(pageInfo.totalPages);
    }
  }, [pageInfo, page]);
  const companyNames = new Map(
    (companyData?.companies.items ?? []).map((company) => [company.id, company.name]),
  );

  const openCreate = () => {
    setEditing(null);
    form.reset(emptyValues);
    setModalOpen(true);
  };
  const openEdit = (contact: ContactRow) => {
    setEditing(contact);
    form.reset({
      firstName: contact.firstName,
      lastName: contact.lastName,
      email: contact.email ?? "",
      phone: contact.phone ?? "",
      jobTitle: contact.jobTitle ?? "",
      companyId: contact.companyId ?? "",
    });
    setModalOpen(true);
  };

  const submit = async (values: ContactFormValues) => {
    const inputValues = {
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email || null,
      phone: values.phone || null,
      jobTitle: values.jobTitle || null,
      companyId: values.companyId || null,
    };
    try {
      if (editing) {
        await updateContact({
          variables: {
            id: editing.id,
            input: { ...inputValues, version: editing.version },
          },
          refetchQueries: ["Contacts", "ContactById"],
        });
        showToast({ title: "Contact updated", variant: "success" });
      } else {
        await createContact({
          variables: { input: inputValues },
          refetchQueries: ["Contacts"],
        });
        showToast({ title: "Contact created", variant: "success" });
      }
      setModalOpen(false);
    } catch (submitError) {
      showToast({
        title: "Unable to save contact",
        description: submitError instanceof Error ? submitError.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteErrorMsg(null);
    try {
      await deleteContact({
        variables: { id: deleteTarget.id, version: deleteTarget.version },
        refetchQueries: ["Contacts"],
      });
      setDeleteTarget(null);
      showToast({ title: "Contact moved to recycle bin", variant: "success" });
    } catch (deleteError) {
      const msg = deleteError instanceof Error ? deleteError.message : "Unable to delete contact";
      setDeleteErrorMsg(msg);
      setDeleteTarget(null);
      showToast({
        title: "Unable to delete contact",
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
      <ErrorFallback title="Contact access unavailable" message="Your role cannot view contacts." />
    );
  }
  if (loading && !data) return <SkeletonTable rows={5} columns={4} />;
  if (error || !data) {
    return (
      <ErrorFallback
        title="Unable to load contacts"
        message={error?.message ?? "Please retry."}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Contacts</h1>
          <p className="text-sm text-muted-foreground">People and workspace relationships.</p>
        </div>
        {canWrite ? (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New contact
          </Button>
        ) : null}
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Contact directory</CardTitle>
          <CardDescription>{pageInfo?.totalCount ?? 0} contacts</CardDescription>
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
                aria-label="Search contacts"
                placeholder="Search name, email, phone…"
                className="pl-9"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <SavedViewsBar
              entityType={SavedViewEntityType.Contact}
              currentSearch={search}
              onApplyView={handleApplyView}
            />
          </div>
          {contacts.length === 0 ? (
            <EmptyState
              title="No contacts found"
              description="Try another search or add your first contact."
              action={canWrite ? <Button onClick={openCreate}>Create a contact</Button> : undefined}
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Contact</th>
                    <th className="px-4 py-2.5 font-medium">Company</th>
                    <th className="px-4 py-2.5 font-medium">Job title</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {contacts.map((contact) => {
                    const name = `${contact.firstName} ${contact.lastName}`;
                    return (
                      <tr key={contact.id}>
                        <td className="px-4 py-3">
                          <Link
                            href={`/contacts/${contact.id}`}
                            className="font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {name}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {contact.email ?? contact.phone ?? "No contact details"}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {contact.company?.name ??
                            (contact.companyId
                              ? (companyNames.get(contact.companyId) ?? (
                                  <Badge>{contact.companyId.slice(0, 8)}</Badge>
                                ))
                              : "—")}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {contact.jobTitle ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-1">
                            {canWrite ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit ${name}`}
                                onClick={() => openEdit(contact)}
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            ) : null}
                            {canDelete ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Delete ${name}`}
                                onClick={() => setDeleteTarget(contact)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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
              itemLabel="contacts"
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
        title={editing ? "Edit contact" : "Create contact"}
        description="Contact details and company links are tenant-scoped."
      >
        <form onSubmit={(event) => void form.handleSubmit(submit)(event)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <ContactInput
              id="contact-first-name"
              label="First name"
              error={form.formState.errors.firstName?.message}
              {...form.register("firstName")}
            />
            <ContactInput
              id="contact-last-name"
              label="Last name"
              error={form.formState.errors.lastName?.message}
              {...form.register("lastName")}
            />
            <ContactInput
              id="contact-email"
              label="Email"
              type="email"
              error={form.formState.errors.email?.message}
              {...form.register("email")}
            />
            <ContactInput
              id="contact-phone"
              label="Phone (E.164)"
              error={form.formState.errors.phone?.message}
              {...form.register("phone")}
            />
            <ContactInput
              id="contact-job-title"
              label="Job title"
              error={form.formState.errors.jobTitle?.message}
              {...form.register("jobTitle")}
            />
          </div>
          {canReadCompanies ? (
            <div className="space-y-1.5">
              <label htmlFor="contact-company" className="text-sm font-medium">
                Company
              </label>
              <SelectField id="contact-company" {...form.register("companyId")}>
                <option value="">No company</option>
                {(companyData?.companies.items ?? []).map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </SelectField>
            </div>
          ) : (
            <ContactInput
              id="contact-company"
              label="Company ID (optional)"
              error={form.formState.errors.companyId?.message}
              {...form.register("companyId")}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating || updating}>
              {creating || updating ? "Saving…" : "Save contact"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete contact?"
        description={`"${deleteTarget ? `${deleteTarget.firstName} ${deleteTarget.lastName}` : ""}" will be soft-deleted.`}
        confirmLabel="Delete contact"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />

      <ModalDialog
        open={Boolean(detailId)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        title="Contact details"
      >
        {detailLoading ? (
          <p className="text-sm text-muted-foreground">Loading contact…</p>
        ) : detailData?.contact ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <ContactDetail
              label="Name"
              value={`${detailData.contact.firstName} ${detailData.contact.lastName}`}
            />
            <ContactDetail label="Email" value={detailData.contact.email} />
            <ContactDetail label="Phone" value={detailData.contact.phone} />
            <ContactDetail label="Job title" value={detailData.contact.jobTitle} />
            <ContactDetail label="Company ID" value={detailData.contact.companyId} />
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Contact details are unavailable.</p>
        )}
      </ModalDialog>
    </div>
  );
}

function ContactInput({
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

function ContactDetail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-medium">{value || "—"}</dd>
    </div>
  );
}
