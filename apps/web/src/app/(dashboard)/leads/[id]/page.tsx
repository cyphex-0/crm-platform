"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorFallback,
  ModalDialog,
  SelectField,
  SkeletonTable,
} from "../../../../components/ui";
import {
  LeadStatus,
  useActivitiesQuery,
  useConvertLeadToDealMutation,
  useLeadByIdQuery,
  useOrganizationUsersQuery,
  usePipelineStagesQuery,
} from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";
import { useToast } from "../../../../providers/toast-provider";

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const leadId = params.id;
  const { user } = useAuth();
  const { showToast } = useToast();
  const role = user?.role;
  const canRead = role ? hasPermission(role, Permission.LEADS_READ) : false;
  const canConvert = role
    ? hasPermission(role, Permission.LEADS_CONVERT) && hasPermission(role, Permission.DEALS_WRITE)
    : false;

  const [convertOpen, setConvertOpen] = useState(false);
  const [stageId, setStageId] = useState("");
  const [conversionError, setConversionError] = useState("");

  const { data, loading, error, refetch } = useLeadByIdQuery({
    variables: { id: leadId },
    skip: !canRead,
  });
  const { data: usersData } = useOrganizationUsersQuery({
    variables: { pagination: { page: 1, pageSize: 100 } },
  });
  const { data: stagesData } = usePipelineStagesQuery({
    variables: { includeInactive: false },
    skip: !canConvert,
  });
  const { data: activitiesData } = useActivitiesQuery({
    variables: { filter: { leadId }, pagination: { page: 1, pageSize: 50 } },
    skip: !canRead,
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
  if (!data.lead) return <ErrorFallback title="Lead not found" message="This lead is unavailable or deleted." />;

  const lead = data.lead;
  const owner = usersData?.organizationUsers.items.find((item) => item.id === lead.ownerId);
  const initialStage = stagesData?.pipelineStages.find((stage) => stage.isInitialQualified);
  const selectedStage = stageId || initialStage?.id || "";

  const openConvert = () => {
    setConversionError("");
    setStageId(initialStage?.id ?? "");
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
            title: `${lead.firstName} ${lead.lastName} - Deal`.slice(0, 160),
            value: lead.estimatedValue ?? undefined,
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
      const conflict = /409|conflict|already converted|deleted/i.test(message);
      const description = conflict
        ? "This lead was already converted or is no longer available."
        : message;
      setConversionError(description);
      showToast({ title: "Unable to convert lead", description, variant: "error" });
    }
  };

  const activities = activitiesData?.activities.items ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {lead.firstName} {lead.lastName}
          </h1>
          <p className="text-sm text-muted-foreground">{lead.companyName ?? "No company"}</p>
        </div>
        {canConvert && lead.status !== LeadStatus.Converted && !lead.convertedAt ? (
          <Button onClick={openConvert}>Convert to Deal</Button>
        ) : null}
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Lead details</CardTitle>
          <CardDescription>Contact, qualification, and ownership information.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <Detail label="Status" value={<Badge variant={lead.status === LeadStatus.Qualified ? "success" : "neutral"}>{lead.status}</Badge>} />
            <Detail label="Score" value={String(lead.score)} />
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

      <Card>
        <CardHeader>
          <CardTitle>Ownership History</CardTitle>
          <CardDescription>LeadOwnershipHistory assignments and reassignments.</CardDescription>
        </CardHeader>
        <CardContent>
          {lead.ownershipHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No ownership changes recorded. Current owner:{" "}
              <span className="font-medium text-foreground">{owner?.fullName ?? lead.ownerId ?? "Unassigned"}</span>.
            </p>
          ) : (
            <ol className="space-y-3">
              {lead.ownershipHistory.map((change) => (
                <li key={change.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="font-medium">
                    {change.previousOwner?.fullName ?? "Unassigned"} → {change.newOwner?.fullName ?? "Unassigned"}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {change.assignmentMode.replaceAll("_", " ")} ·{" "}
                    {change.changedBy?.fullName ?? "System"} ·{" "}
                    {new Date(change.changedAt).toLocaleString()}
                  </div>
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
                  {activity.body ? <p className="mt-1 text-sm text-muted-foreground">{activity.body}</p> : null}
                  <p className="mt-2 text-xs text-muted-foreground">{new Date(activity.occurredAt).toLocaleString()}</p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <ModalDialog open={convertOpen} onOpenChange={setConvertOpen} title="Convert lead to deal" description="Choose the initial stage for the new deal.">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="pipeline-stage" className="text-sm font-medium">Pipeline stage</label>
            <SelectField id="pipeline-stage" value={selectedStage} onChange={(event) => setStageId(event.target.value)}>
              <option value="">Select a stage</option>
              {stagesData?.pipelineStages.map((stage) => <option key={stage.id} value={stage.id}>{stage.name}{stage.isInitialQualified ? " (initial qualified)" : ""}</option>)}
            </SelectField>
          </div>
          {conversionError ? <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{conversionError}</div> : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConvertOpen(false)}>Cancel</Button>
            <Button disabled={!selectedStage || converting} onClick={() => void handleConvert()}>{converting ? "Converting…" : "Convert to deal"}</Button>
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
