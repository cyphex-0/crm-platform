"use client";

import { ApolloError } from "@apollo/client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { DraftEmailModal, DraftWithAiButton } from "../../../../components/ai/draft-email-modal";
import { InteractionSummaryCard } from "../../../../components/ai/interaction-summary-card";
import { ScoreBreakdownPopover } from "../../../../components/scoring/score-breakdown-popover";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorFallback,
  Input,
  ModalDialog,
  SelectField,
  SkeletonTable,
} from "../../../../components/ui";
import {
  AiSummaryEntityType,
  LeadStatus,
  useActivitiesQuery,
  useCompaniesQuery,
  useConvertLeadToDealMutation,
  useFindLeadDuplicatesQuery,
  useLeadByIdQuery,
  useOrganizationSettingsQuery,
  useOrganizationUsersQuery,
  usePipelineStagesQuery,
} from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";
import { useToast } from "../../../../providers/toast-provider";

function isConflictError(err: unknown): boolean {
  if (err instanceof ApolloError) {
    return err.graphQLErrors.some((gqlErr) => {
      const code = gqlErr.extensions?.code;
      return code === "CONFLICT" || code === "VERSION_CONFLICT";
    });
  }
  return err instanceof Error && /409|conflict|already converted|deleted/i.test(err.message);
}

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const leadId = params.id;
  const { user } = useAuth();
  const { showToast } = useToast();
  const role = user?.role;
  const canRead = role ? hasPermission(role, Permission.LEADS_READ) : false;
  const canReadActivities = role ? hasPermission(role, Permission.ACTIVITIES_READ) : false;
  const canReadCompanies = role ? hasPermission(role, Permission.COMPANIES_READ) : false;
  const canReadContacts = role ? hasPermission(role, Permission.CONTACTS_READ) : false;
  const canConvert = role
    ? hasPermission(role, Permission.LEADS_CONVERT) && hasPermission(role, Permission.DEALS_WRITE)
    : false;
  const canUseAi = role ? hasPermission(role, Permission.AI_USE) : false;
  const canWriteTasks = role ? hasPermission(role, Permission.TASKS_WRITE) : false;

  const [convertOpen, setConvertOpen] = useState(false);
  const [aiEmailOpen, setAiEmailOpen] = useState(false);
  const [stageId, setStageId] = useState("");
  const [dealTitle, setDealTitle] = useState("");
  const [dealValue, setDealValue] = useState("");
  const [dealCurrency, setDealCurrency] = useState("");
  const [expectedCloseDate, setExpectedCloseDate] = useState("");
  const [existingCompanyId, setExistingCompanyId] = useState("");
  const [existingContactId, setExistingContactId] = useState("");
  const [conversionError, setConversionError] = useState("");

  const { data, loading, error, refetch } = useLeadByIdQuery({
    variables: { id: leadId },
    skip: !canRead,
  });
  const { data: usersData } = useOrganizationUsersQuery({
    variables: { pagination: { page: 1, pageSize: 100 } },
  });
  const { data: settingsData } = useOrganizationSettingsQuery({
    skip: !canConvert,
  });
  const { data: stagesData } = usePipelineStagesQuery({
    variables: { includeInactive: false },
    skip: !canConvert,
  });
  const { data: activitiesData } = useActivitiesQuery({
    variables: { filter: { leadId }, pagination: { page: 1, pageSize: 50 } },
    skip: !canReadActivities,
  });

  const lead = data?.lead;
  const { data: companyMatchesData } = useCompaniesQuery({
    variables: {
      filter: { search: lead?.companyName ?? undefined },
      pagination: { page: 1, pageSize: 10 },
    },
    skip: !convertOpen || !canReadCompanies || !lead?.companyName,
  });
  const { data: contactMatchesData } = useFindLeadDuplicatesQuery({
    variables: { email: lead?.email ?? undefined, phone: lead?.phone ?? undefined },
    skip: !convertOpen || !canReadContacts || (!lead?.email && !lead?.phone),
    fetchPolicy: "no-cache",
  });
  const [convertLead, { loading: converting }] = useConvertLeadToDealMutation();

  if (!canRead) {
    return <ErrorFallback title="Lead access unavailable" message="Your role cannot view leads." />;
  }
  if (loading && !data) return <SkeletonTable rows={5} columns={4} />;
  if (error || !data) {
    return (
      <ErrorFallback
        title="Unable to load lead"
        message={error?.message ?? "Lead not found."}
        onRetry={() => void refetch()}
      />
    );
  }
  if (!lead) {
    return <ErrorFallback title="Lead not found" message="This lead is unavailable or deleted." />;
  }

  const owner = usersData?.organizationUsers.items.find((item) => item.id === lead.ownerId);
  const openStages = (stagesData?.pipelineStages ?? []).filter((stage) => !stage.isClosed);
  const initialStage = openStages.find((stage) => stage.isInitialQualified);
  const defaultCurrency = settingsData?.organizationSettings.defaultCurrency ?? "";
  const selectedStage = stageId || initialStage?.id || "";
  const matchingCompanies = companyMatchesData?.companies.items ?? [];
  const matchingContacts = (contactMatchesData?.findLeadDuplicates ?? []).filter(
    (match) => match.entityType === "CONTACT",
  );

  const openConvert = () => {
    setConversionError("");
    setStageId(initialStage?.id ?? "");
    setDealTitle(`${lead.firstName} ${lead.lastName} - Deal`.slice(0, 160));
    setDealValue(lead.estimatedValue ?? "");
    setDealCurrency(defaultCurrency);
    setExpectedCloseDate("");
    setExistingCompanyId("");
    setExistingContactId("");
    setConvertOpen(true);
  };

  const handleConvert = async () => {
    if (!selectedStage) return;
    setConversionError("");
    try {
      await convertLead({
        variables: {
          id: lead.id,
          input: {
            stageId: selectedStage,
            version: lead.version,
            title: dealTitle.trim() || `${lead.firstName} ${lead.lastName} - Deal`.slice(0, 160),
            value: dealValue.trim() || undefined,
            currency: dealCurrency.trim() ? dealCurrency.trim().toUpperCase() : undefined,
            expectedCloseDate: expectedCloseDate
              ? new Date(`${expectedCloseDate}T00:00:00.000Z`).toISOString()
              : undefined,
            existingCompanyId: existingCompanyId || undefined,
            existingContactId: existingContactId || undefined,
          },
        },
        refetchQueries: ["LeadById", "Leads", "Deals"],
        fetchPolicy: "no-cache",
      });
      setConvertOpen(false);
      showToast({ title: "Lead converted to deal", variant: "success" });
      await refetch();
    } catch (conversionCatch) {
      const message =
        conversionCatch instanceof Error ? conversionCatch.message : "Unable to convert lead";
      const description = isConflictError(conversionCatch)
        ? "This lead was already converted or is no longer available."
        : message;
      setConversionError(description);
      showToast({ title: "Unable to convert lead", description, variant: "error" });
    }
  };

  const activities = activitiesData?.activities.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/leads"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to leads
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            {lead.firstName} {lead.lastName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {[lead.jobTitle, lead.companyName].filter(Boolean).join(" · ") || "No company"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canUseAi ? <DraftWithAiButton onClick={() => setAiEmailOpen(true)} /> : null}
          {canConvert && lead.status !== LeadStatus.Converted && !lead.convertedAt ? (
            <Button onClick={openConvert}>Convert to Deal</Button>
          ) : null}
        </div>
      </div>

      {lead.convertedAt ? (
        <Card>
          <CardHeader>
            <CardTitle>Converted records</CardTitle>
            <CardDescription>
              Converted on {new Date(lead.convertedAt).toLocaleString()}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-4 text-sm">
            {lead.convertedCompany ? (
              <div>
                <span className="text-xs text-muted-foreground">Company: </span>
                <Link href="/companies" className="font-medium text-primary hover:underline">
                  {lead.convertedCompany.name}
                </Link>
              </div>
            ) : null}
            {lead.convertedContact ? (
              <div>
                <span className="text-xs text-muted-foreground">Contact: </span>
                <Link href="/contacts" className="font-medium text-primary hover:underline">
                  {lead.convertedContact.firstName} {lead.convertedContact.lastName}
                </Link>
              </div>
            ) : null}
            {lead.convertedDeal ? (
              <div>
                <span className="text-xs text-muted-foreground">Deal: </span>
                <Link href="/deals" className="font-medium text-primary hover:underline">
                  {lead.convertedDeal.title}
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Lead details</CardTitle>
          <CardDescription>Contact, qualification, and ownership information.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <Detail
              label="Status"
              value={
                <Badge variant={lead.status === LeadStatus.Qualified ? "success" : "neutral"}>
                  {lead.status}
                </Badge>
              }
            />
            <Detail
              label="Score"
              value={
                <ScoreBreakdownPopover
                  score={lead.score}
                  scoreTier={lead.scoreTier}
                  scoreBreakdownJson={lead.scoreBreakdownJson}
                />
              }
            />
            <Detail label="Source" value={lead.source.replaceAll("_", " ")} />
            <Detail label="Email" value={lead.email} />
            <Detail label="Phone" value={lead.phone} />
            <Detail label="Owner" value={owner?.fullName ?? lead.ownerId ?? "Unassigned"} />
            <Detail label="Estimated value" value={lead.estimatedValue} />
            <Detail label="Tags" value={lead.tags.length ? lead.tags.join(", ") : "None"} />
            <Detail label="Notes" value={lead.notes} />
          </dl>
        </CardContent>
      </Card>

      {canUseAi ? (
        <InteractionSummaryCard
          entityType={AiSummaryEntityType.Lead}
          entityId={lead.id}
          canCreateTask={canWriteTasks}
        />
      ) : null}

      <DraftEmailModal
        open={aiEmailOpen}
        onOpenChange={setAiEmailOpen}
        entityType={AiSummaryEntityType.Lead}
        entityId={lead.id}
        defaultToEmail={lead.email}
        onSent={() => void refetch()}
      />

      <Card>
        <CardHeader>
          <CardTitle>Ownership History</CardTitle>
          <CardDescription>Assignments and reassignments for this lead.</CardDescription>
        </CardHeader>
        <CardContent>
          {lead.ownershipHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No ownership changes recorded. Current owner:{" "}
              <span className="font-medium text-foreground">
                {owner?.fullName ?? lead.ownerId ?? "Unassigned"}
              </span>
              .
            </p>
          ) : (
            <ol className="space-y-3">
              {lead.ownershipHistory.map((change) => (
                <li key={change.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="font-medium">
                    {change.previousOwner?.fullName ?? "Unassigned"} →{" "}
                    {change.newOwner?.fullName ?? "Unassigned"}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {change.assignmentMode.replaceAll("_", " ")} ·{" "}
                    {change.changedBy?.fullName ?? "System"} ·{" "}
                    {new Date(change.changedAt).toLocaleString()}
                  </div>
                  {change.reason ? (
                    <p className="mt-1 text-xs text-muted-foreground">{change.reason}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Activity timeline</CardTitle>
          <CardDescription>{activities.length} linked activities</CardDescription>
        </CardHeader>
        <CardContent>
          {activities.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activities are linked to this lead.</p>
          ) : (
            <ol className="space-y-3">
              {activities.map((activity) => (
                <li key={activity.id} className="rounded-md border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{activity.subject}</p>
                    <Badge variant="neutral">{activity.type}</Badge>
                  </div>
                  {activity.body ? (
                    <p className="mt-1 text-sm text-muted-foreground">{activity.body}</p>
                  ) : null}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {new Date(activity.occurredAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <ModalDialog
        open={convertOpen}
        onOpenChange={setConvertOpen}
        title="Convert lead to deal"
        description="Configure the new deal and optionally link matching existing records."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="deal-title" className="text-sm font-medium">
              Deal title
            </label>
            <Input
              id="deal-title"
              value={dealTitle}
              onChange={(event) => setDealTitle(event.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="deal-value" className="text-sm font-medium">
                Value
              </label>
              <Input
                id="deal-value"
                placeholder="0.00"
                value={dealValue}
                onChange={(event) => setDealValue(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="deal-currency" className="text-sm font-medium">
                Currency
              </label>
              <Input
                id="deal-currency"
                maxLength={3}
                placeholder={defaultCurrency || "Org default"}
                value={dealCurrency}
                onChange={(event) => setDealCurrency(event.target.value.toUpperCase())}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="pipeline-stage" className="text-sm font-medium">
                Pipeline stage
              </label>
              <SelectField
                id="pipeline-stage"
                value={selectedStage}
                onChange={(event) => setStageId(event.target.value)}
              >
                <option value="">Select a stage</option>
                {openStages.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.name}
                    {stage.isInitialQualified ? " (initial qualified)" : ""}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="expected-close-date" className="text-sm font-medium">
                Expected close date
              </label>
              <Input
                id="expected-close-date"
                type="date"
                value={expectedCloseDate}
                onChange={(event) => setExpectedCloseDate(event.target.value)}
              />
            </div>
          </div>
          {matchingCompanies.length > 0 ? (
            <div className="space-y-1.5">
              <label htmlFor="existing-company" className="text-sm font-medium">
                Company match
              </label>
              <SelectField
                id="existing-company"
                value={existingCompanyId}
                onChange={(event) => setExistingCompanyId(event.target.value)}
              >
                <option value="">Auto-match or create new company</option>
                {matchingCompanies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </SelectField>
            </div>
          ) : null}
          {matchingContacts.length > 0 ? (
            <div className="space-y-1.5">
              <label htmlFor="existing-contact" className="text-sm font-medium">
                Contact match
              </label>
              <SelectField
                id="existing-contact"
                value={existingContactId}
                onChange={(event) => setExistingContactId(event.target.value)}
              >
                <option value="">Auto-match or create new contact</option>
                {matchingContacts.map((match) => (
                  <option key={match.entityId} value={match.entityId}>
                    Contact {match.entityId.slice(0, 8)}… ({match.matchType})
                  </option>
                ))}
              </SelectField>
            </div>
          ) : null}
          {conversionError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {conversionError}
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConvertOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!selectedStage || converting} onClick={() => void handleConvert()}>
              {converting ? "Converting…" : "Convert to deal"}
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-medium">{value ?? "—"}</dd>
    </div>
  );
}
