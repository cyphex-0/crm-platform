"use client";

import { Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";
import {
  LeadSource,
  RoutingStrategy,
  useOrganizationUsersQuery,
  useRoutingRulesQuery,
  useToggleMyRoutingAvailabilityMutation,
  useUpsertRoutingRuleMutation,
  useWorkspaceSummaryQuery,
} from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";
import { useToast } from "../../../../providers/toast-provider";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  ModalDialog,
  SelectField,
  SkeletonTable,
} from "../../../../components/ui";

const ALL_SOURCES: readonly LeadSource[] = [
  LeadSource.Website,
  LeadSource.Facebook,
  LeadSource.Referral,
  LeadSource.ColdCall,
  LeadSource.Event,
  LeadSource.Other,
];

export default function RoutingSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const canManage = Boolean(user && hasPermission(user.role, Permission.ROUTING_MANAGE));
  const canReadUsers = Boolean(user && hasPermission(user.role, Permission.USERS_READ));

  const { data: summaryData, refetch: refetchSummary } = useWorkspaceSummaryQuery();
  const { data, loading, refetch } = useRoutingRulesQuery({
    fetchPolicy: "cache-and-network",
  });
  const { data: usersData } = useOrganizationUsersQuery({
    variables: { pagination: { page: 1, pageSize: 100 } },
    skip: !canReadUsers,
  });

  const [upsertRule, { loading: saving }] = useUpsertRoutingRuleMutation();
  const [toggleAvailability, { loading: toggling }] = useToggleMyRoutingAvailabilityMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [strategy, setStrategy] = useState<RoutingStrategy>(RoutingStrategy.RoundRobin);
  const [priority, setPriority] = useState("100");
  const [isActive, setIsActive] = useState(true);
  const [respectMaxActiveLeads, setRespectMaxActiveLeads] = useState(true);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedSources, setSelectedSources] = useState<LeadSource[]>([]);
  const [fallbackManagerId, setFallbackManagerId] = useState("");

  const activeUsers = (usersData?.organizationUsers.items ?? []).filter(
    (u) => u.status === "ACTIVE",
  );
  const managers = activeUsers.filter((u) => u.role === "ADMIN" || u.role === "MANAGER");
  const rules = data?.routingRules ?? [];
  const isAvailable = summaryData?.me.isAvailableForRouting ?? true;

  const openCreateModal = () => {
    setEditingId(undefined);
    setName("");
    setStrategy(RoutingStrategy.RoundRobin);
    setPriority("100");
    setIsActive(true);
    setRespectMaxActiveLeads(true);
    setSelectedUserIds(activeUsers.filter((u) => u.isRoutingEligible).map((u) => u.id));
    setSelectedSources([]);
    setFallbackManagerId(managers[0]?.id ?? "");
    setModalOpen(true);
  };

  const openEditModal = (rule: (typeof rules)[number]) => {
    setEditingId(rule.id);
    setName(rule.name);
    setStrategy(rule.strategy);
    setPriority(String(rule.priority));
    setIsActive(rule.isActive);
    setRespectMaxActiveLeads(rule.respectMaxActiveLeads);
    setSelectedUserIds(rule.eligibleUserIdsJson);
    setSelectedSources(rule.matchConditionsJson?.sources ?? []);
    setFallbackManagerId(rule.fallbackManagerId ?? "");
    setModalOpen(true);
  };

  const toggleUserSelection = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSourceSelection = (source: LeadSource) => {
    setSelectedSources((prev) =>
      prev.includes(source) ? prev.filter((item) => item !== source) : [...prev, source],
    );
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || selectedUserIds.length === 0) {
      showToast({
        title: "Validation error",
        description: "Provide a rule name and select at least one eligible rep.",
        variant: "error",
      });
      return;
    }

    try {
      await upsertRule({
        variables: {
          input: {
            ...(editingId ? { id: editingId } : {}),
            name: name.trim(),
            strategy,
            priority: Number.parseInt(priority, 10) || 100,
            isActive,
            respectMaxActiveLeads,
            eligibleUserIdsJson: selectedUserIds,
            matchConditionsJson: selectedSources.length > 0 ? { sources: selectedSources } : null,
            fallbackManagerId: fallbackManagerId || null,
          },
        },
      });
      setModalOpen(false);
      showToast({ title: "Routing rule saved", variant: "success" });
      await refetch();
    } catch (error) {
      showToast({
        title: "Failed to save routing rule",
        description: error instanceof Error ? error.message : "Could not save rule.",
        variant: "error",
      });
    }
  };

  const handleToggleMyAvailability = async () => {
    try {
      await toggleAvailability({
        variables: { isAvailable: !isAvailable },
      });
      await refetchSummary();
      showToast({
        title: !isAvailable ? "Marked available for routing" : "Paused routing availability",
        variant: "success",
      });
    } catch (error) {
      showToast({
        title: "Could not update availability",
        description: error instanceof Error ? error.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Lead Routing Rules</h1>
          <p className="text-sm text-muted-foreground">
            Configure concurrency-safe Round-Robin and Least-Active-Load lead distribution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={toggling}
            onClick={() => void handleToggleMyAvailability()}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{isAvailable ? "Routing: Available" : "Routing: Paused"}</span>
          </Button>
          {canManage ? (
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Routing Rule</span>
            </Button>
          ) : null}
        </div>
      </div>

      {loading && rules.length === 0 ? (
        <SkeletonTable rows={4} columns={4} />
      ) : rules.length === 0 ? (
        <EmptyState
          title="No routing rules configured"
          description="Create a Round-Robin or Least-Active-Load rule to automatically distribute incoming leads."
          action={
            canManage ? (
              <Button size="sm" onClick={openCreateModal}>
                Create Routing Rule
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4">
          {rules.map((rule) => (
            <Card key={rule.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{rule.name}</CardTitle>
                    <Badge variant={rule.isActive ? "success" : "neutral"}>
                      {rule.isActive ? "Active" : "Paused"}
                    </Badge>
                    <Badge variant="primary">{rule.strategy}</Badge>
                    <Badge variant="neutral">Priority {rule.priority}</Badge>
                  </div>
                  <CardDescription>
                    {rule.matchConditionsJson?.sources?.length
                      ? `Sources: ${rule.matchConditionsJson.sources.join(", ")}`
                      : "Matches all lead sources"}{" "}
                    · {rule.eligibleUserIdsJson.length} eligible reps
                    {rule.lastAssignedUser
                      ? ` · Last assigned: ${rule.lastAssignedUser.fullName}`
                      : ""}
                  </CardDescription>
                </div>

                {canManage ? (
                  <Button variant="secondary" size="sm" onClick={() => openEditModal(rule)}>
                    Edit
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span>
                  Max Active Leads Cap:{" "}
                  <strong className="text-foreground">
                    {rule.respectMaxActiveLeads ? "Enforced" : "Ignored"}
                  </strong>
                </span>
                <span>
                  Fallback Manager:{" "}
                  <strong className="text-foreground">
                    {rule.fallbackManager?.fullName ?? "None (leave unassigned)"}
                  </strong>
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingId ? "Edit Routing Rule" : "Create Routing Rule"}
        description="Define who receives incoming leads and in what order."
      >
        <form onSubmit={(e) => void handleSaveRule(e)} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Rule Name</span>
            <Input
              placeholder="e.g. Inbound Web Round-Robin…"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Strategy</span>
              <SelectField
                value={strategy}
                onChange={(e) => setStrategy(e.target.value as RoutingStrategy)}
              >
                <option value={RoutingStrategy.RoundRobin}>Round Robin</option>
                <option value={RoutingStrategy.LeastActiveLoad}>Least Active Load</option>
              </SelectField>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">Priority (lower = first)</span>
              <Input
                type="number"
                min={1}
                max={10000}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-foreground">
              Match Lead Sources (leave empty for all)
            </span>
            <div className="flex flex-wrap gap-2">
              {ALL_SOURCES.map((src) => {
                const checked = selectedSources.includes(src);
                return (
                  <button
                    key={src}
                    type="button"
                    onClick={() => toggleSourceSelection(src)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      checked
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {src}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-foreground">
              Eligible Team Members ({selectedUserIds.length} selected)
            </span>
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-border p-2">
              {activeUsers.map((member) => (
                <label
                  key={member.id}
                  className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs hover:bg-muted"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedUserIds.includes(member.id)}
                      onChange={() => toggleUserSelection(member.id)}
                      className="h-3.5 w-3.5 rounded border-border"
                    />
                    <span className="font-medium text-foreground">{member.fullName}</span>
                  </span>
                  <span className="text-muted-foreground">{member.role}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-foreground">Fallback Manager</span>
            <SelectField
              value={fallbackManagerId}
              onChange={(e) => setFallbackManagerId(e.target.value)}
            >
              <option value="">None (leave unassigned)</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.role})
                </option>
              ))}
            </SelectField>
          </label>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-border"
              />
              <span>Rule is active</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
              <input
                type="checkbox"
                checked={respectMaxActiveLeads}
                onChange={(e) => setRespectMaxActiveLeads(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-border"
              />
              <span>Respect max active leads cap</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save Rule"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
