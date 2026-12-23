"use client";

import { ArrowLeft, BriefcaseBusiness, Building2, CheckSquare, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ActivityTimelinePane } from "../../../../components/crm/activity-timeline-pane";
import { AttachmentsPane } from "../../../../components/crm/attachments-pane";
import { ContractRenewalCard } from "../../../../components/renewals/contract-renewal-card";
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
import { ActivityEntityType, useCompany360Query } from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";

export default function Company360Page() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;
  const { user } = useAuth();
  const canRead = user ? hasPermission(user.role, Permission.COMPANIES_READ) : false;
  const canWrite = user ? hasPermission(user.role, Permission.COMPANIES_WRITE) : false;
  const canDelete = user ? hasPermission(user.role, Permission.COMPANIES_DELETE) : false;
  const canManageRenewals = user ? hasPermission(user.role, Permission.RENEWALS_MANAGE) : false;

  const { data, loading, error, refetch } = useCompany360Query({
    variables: { id: companyId },
    skip: !canRead || !companyId,
    fetchPolicy: "cache-and-network",
  });

  if (!canRead) {
    return (
      <ErrorFallback
        title="Company access unavailable"
        message="Your role does not have permission to view companies."
      />
    );
  }

  if (loading && !data) {
    return <SkeletonTable rows={6} columns={3} />;
  }

  if (error) {
    return (
      <ErrorFallback
        title="Unable to load company profile"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }

  const profile = data?.company360;
  if (!profile) {
    return (
      <EmptyState
        title="Company not found"
        description="This company may have been deleted or is outside your visibility scope."
        action={
          <Link href="/companies" className="text-sm font-medium text-primary hover:underline">
            Back to Companies
          </Link>
        }
      />
    );
  }

  const { company, contacts, deals, attachments, openTasksCount, timeline } = profile;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/companies"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Companies</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-semibold tracking-tight">{company.name}</h1>
            {company.industry ? <Badge variant="neutral">{company.industry}</Badge> : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Owner: {company.owner?.fullName ?? "Unassigned"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Pane: Details & Linked Entities */}
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle>Company Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Website</p>
                {company.website ? (
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all text-primary hover:underline"
                  >
                    {company.website}
                  </a>
                ) : (
                  <p className="text-muted-foreground">—</p>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Phone</p>
                <p>{company.phone ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Address</p>
                <p className="whitespace-pre-wrap">{company.address ?? "—"}</p>
              </div>
              {company.notes ? (
                <div>
                  <p className="text-xs text-muted-foreground">Notes</p>
                  <p className="whitespace-pre-wrap text-foreground/90">{company.notes}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <ContractRenewalCard
            companyId={company.id}
            companyName={company.name}
            version={company.version}
            lifecycleStatus={company.lifecycleStatus}
            contractStartDate={company.contractStartDate}
            contractEndDate={company.contractEndDate}
            expectedRenewalAmount={company.expectedRenewalAmount}
            renewalAlertTierSent={company.renewalAlertTierSent}
            defaultContactId={contacts[0]?.id ?? null}
            latestWonDealId={deals.find((d) => d.status === "WON")?.id ?? null}
            canManage={canManageRenewals}
            onUpdated={() => void refetch()}
          />

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>Contacts ({contacts.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {contacts.length === 0 ? (
                <p className="text-xs text-muted-foreground">No linked contacts.</p>
              ) : (
                <ul className="space-y-2">
                  {contacts.map((contact) => (
                    <li key={contact.id} className="text-sm">
                      <Link
                        href={`/contacts/${contact.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {contact.firstName} {contact.lastName}
                      </Link>
                      {contact.jobTitle ? (
                        <p className="text-xs text-muted-foreground">{contact.jobTitle}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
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
        <div className="lg:col-span-6">
          <ActivityTimelinePane
            entityType={ActivityEntityType.Company}
            entityId={company.id}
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
              <CardDescription>Scheduled follow-ups on this account</CardDescription>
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
            entityField="companyId"
            entityId={company.id}
            attachments={attachments}
            canWrite={canWrite}
            canDelete={canDelete}
            onMutated={() => void refetch()}
          />
        </div>
      </div>
    </div>
  );
}
