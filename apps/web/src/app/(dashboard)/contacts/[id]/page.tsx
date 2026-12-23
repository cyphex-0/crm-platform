"use client";

import { ArrowLeft, BriefcaseBusiness, Building2, CheckSquare, ContactRound } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { DraftEmailModal, DraftWithAiButton } from "../../../../components/ai/draft-email-modal";
import { InteractionSummaryCard } from "../../../../components/ai/interaction-summary-card";
import { ActivityTimelinePane } from "../../../../components/crm/activity-timeline-pane";
import { AttachmentsPane } from "../../../../components/crm/attachments-pane";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorFallback,
  SkeletonTable,
} from "../../../../components/ui";
import {
  ActivityEntityType,
  AiSummaryEntityType,
  useContact360Query,
} from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";

export default function Contact360Page() {
  const params = useParams<{ id: string }>();
  const contactId = params.id;
  const { user } = useAuth();
  const canRead = user ? hasPermission(user.role, Permission.CONTACTS_READ) : false;
  const canWrite = user ? hasPermission(user.role, Permission.CONTACTS_WRITE) : false;
  const canDelete = user ? hasPermission(user.role, Permission.CONTACTS_DELETE) : false;
  const canUseAi = user ? hasPermission(user.role, Permission.AI_USE) : false;
  const canWriteTasks = user ? hasPermission(user.role, Permission.TASKS_WRITE) : false;
  const [aiEmailOpen, setAiEmailOpen] = useState(false);

  const { data, loading, error, refetch } = useContact360Query({
    variables: { id: contactId },
    skip: !canRead || !contactId,
    fetchPolicy: "cache-and-network",
  });

  if (!canRead) {
    return (
      <ErrorFallback
        title="Contact access unavailable"
        message="Your role does not have permission to view contacts."
      />
    );
  }

  if (loading && !data) {
    return <SkeletonTable rows={6} columns={3} />;
  }

  if (error) {
    return (
      <ErrorFallback
        title="Unable to load contact profile"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }

  const profile = data?.contact360;
  if (!profile) {
    return (
      <EmptyState
        title="Contact not found"
        description="This contact may have been deleted or is outside your visibility scope."
        action={
          <Link href="/contacts" className="text-sm font-medium text-primary hover:underline">
            Back to Contacts
          </Link>
        }
      />
    );
  }

  const { contact, company, deals, attachments, openTasksCount, timeline } = profile;
  const fullName = `${contact.firstName} ${contact.lastName}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/contacts"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Contacts</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <ContactRound className="h-5 w-5 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-semibold tracking-tight">{fullName}</h1>
            {contact.jobTitle ? <Badge variant="neutral">{contact.jobTitle}</Badge> : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Owner: {contact.owner?.fullName ?? "Unassigned"}
          </p>
        </div>
        {canUseAi ? <DraftWithAiButton onClick={() => setAiEmailOpen(true)} /> : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Pane: Details & Linked Entities */}
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle>Contact Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Email</p>
                {contact.email ? (
                  <a
                    href={`mailto:${contact.email}`}
                    className="break-all text-primary hover:underline"
                  >
                    {contact.email}
                  </a>
                ) : (
                  <p className="text-muted-foreground">—</p>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Phone</p>
                <p>{contact.phone ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Job Title</p>
                <p>{contact.jobTitle ?? "—"}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Parent Company</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {company ? (
                <div className="space-y-1 text-sm">
                  <Link
                    href={`/companies/${company.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {company.name}
                  </Link>
                  {company.industry ? (
                    <p className="text-xs text-muted-foreground">{company.industry}</p>
                  ) : null}
                  {company.phone ? (
                    <p className="text-xs text-muted-foreground">{company.phone}</p>
                  ) : null}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No company linked.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
                <span>Deals ({deals.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {deals.length === 0 ? (
                <p className="text-xs text-muted-foreground">No linked deals.</p>
              ) : (
                <ul className="space-y-2.5">
                  {deals.map((deal) => (
                    <li key={deal.id} className="rounded-md border border-border p-2.5 text-sm">
                      <p className="font-medium text-foreground">{deal.title}</p>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground">
                        <span>
                          {deal.currency} {String(deal.amount ?? deal.value)}
                        </span>
                        <Badge variant="neutral">{deal.stage?.name ?? deal.status}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Centre Pane: Unified Communication Timeline */}
        <div className="space-y-6 lg:col-span-6">
          {canUseAi ? (
            <InteractionSummaryCard
              entityType={AiSummaryEntityType.Contact}
              entityId={contact.id}
              canCreateTask={canWriteTasks}
            />
          ) : null}
          <ActivityTimelinePane
            entityType={ActivityEntityType.Contact}
            entityId={contact.id}
            initialItems={timeline.items}
            initialTotalCount={timeline.totalCount}
            initialHasNextPage={timeline.pageInfo.hasNextPage}
            initialEndCursor={timeline.pageInfo.endCursor ?? null}
            onMutated={() => void refetch()}
          />
        </div>

        {/* Right Pane: Open Tasks & Attachments */}
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4" aria-hidden="true" />
                <span>Open Tasks</span>
              </CardTitle>
              <CardDescription>Scheduled follow-ups for this contact</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-foreground">{openTasksCount}</p>
              <p className="text-xs text-muted-foreground">
                {openTasksCount === 0
                  ? "No open tasks due"
                  : `${openTasksCount} open follow-up task${openTasksCount === 1 ? "" : "s"}`}
              </p>
            </CardContent>
          </Card>

          <AttachmentsPane
            entityField="contactId"
            entityId={contact.id}
            attachments={attachments}
            canWrite={canWrite}
            canDelete={canDelete}
            onMutated={() => void refetch()}
          />
        </div>
      </div>

      <DraftEmailModal
        open={aiEmailOpen}
        onOpenChange={setAiEmailOpen}
        entityType={AiSummaryEntityType.Contact}
        entityId={contact.id}
        defaultToEmail={contact.email}
        onSent={() => void refetch()}
      />
    </div>
  );
}
