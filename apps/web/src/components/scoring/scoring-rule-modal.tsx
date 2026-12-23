"use client";

import { useEffect, useState } from "react";
import { LeadScoringRuleType, LeadSource } from "../../graphql/generated";
import { Button, Input, ModalDialog, SelectField } from "../ui";

export interface ScoringRuleItem {
  id: string;
  name: string;
  ruleType: LeadScoringRuleType;
  conditionJson: Record<string, unknown>;
  points: number;
  isActive: boolean;
}

const SCORABLE_FIELDS = [
  { value: "email", label: "Email Address" },
  { value: "phone", label: "Phone Number" },
  { value: "companyName", label: "Company Name" },
  { value: "jobTitle", label: "Job Title" },
  { value: "estimatedValue", label: "Estimated Value" },
  { value: "notes", label: "Notes" },
  { value: "notesSummary", label: "Notes Summary" },
] as const;

interface ScoringRuleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingRule: ScoringRuleItem | null;
  saving: boolean;
  onSubmit: (payload: {
    id?: string;
    name: string;
    ruleType: LeadScoringRuleType;
    conditionJson: Record<string, unknown>;
    points: number;
    isActive: boolean;
  }) => Promise<void>;
}

export function ScoringRuleModal({
  open,
  onOpenChange,
  editingRule,
  saving,
  onSubmit,
}: ScoringRuleModalProps) {
  const [name, setName] = useState("");
  const [ruleType, setRuleType] = useState<LeadScoringRuleType>(LeadScoringRuleType.FieldPresent);
  const [points, setPoints] = useState("15");
  const [isActive, setIsActive] = useState(true);
  const [field, setField] = useState("email");
  const [source, setSource] = useState<LeadSource>(LeadSource.Website);
  const [minActivities, setMinActivities] = useState("2");
  const [minEngagements, setMinEngagements] = useState("1");
  const [inactiveDays, setInactiveDays] = useState("14");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (editingRule) {
      setName(editingRule.name);
      setRuleType(editingRule.ruleType);
      setPoints(String(editingRule.points));
      setIsActive(editingRule.isActive);
      const cond = editingRule.conditionJson ?? {};
      setField(String(cond.field ?? "email"));
      setSource((cond.source as LeadSource) ?? LeadSource.Website);
      setMinActivities(String(cond.minActivities ?? 2));
      setMinEngagements(String(cond.minEngagements ?? 1));
      setInactiveDays(String(cond.inactiveDays ?? 14));
    } else {
      setName("");
      setRuleType(LeadScoringRuleType.FieldPresent);
      setPoints("15");
      setIsActive(true);
      setField("email");
      setSource(LeadSource.Website);
      setMinActivities("2");
      setMinEngagements("1");
      setInactiveDays("14");
    }
  }, [open, editingRule]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const parsedPoints = Number.parseInt(points, 10);
    if (!name.trim()) {
      setError("Rule name is required.");
      return;
    }
    if (!Number.isFinite(parsedPoints) || parsedPoints < -100 || parsedPoints > 100) {
      setError("Points must be an integer between -100 and 100.");
      return;
    }

    let conditionJson: Record<string, unknown> = {};
    if (ruleType === LeadScoringRuleType.FieldPresent) {
      conditionJson = { field };
    } else if (ruleType === LeadScoringRuleType.SourceEquals) {
      conditionJson = { source };
    } else if (ruleType === LeadScoringRuleType.ActivityCountGte) {
      conditionJson = { minActivities: Math.max(1, Number.parseInt(minActivities, 10) || 1) };
    } else if (ruleType === LeadScoringRuleType.EmailEngaged) {
      conditionJson = { minEngagements: Math.max(1, Number.parseInt(minEngagements, 10) || 1) };
    } else if (ruleType === LeadScoringRuleType.InactivityPenalty) {
      conditionJson = { inactiveDays: Math.max(1, Number.parseInt(inactiveDays, 10) || 14) };
    }

    await onSubmit({
      id: editingRule?.id,
      name: name.trim(),
      ruleType,
      conditionJson,
      points: parsedPoints,
      isActive,
    });
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingRule ? "Edit scoring rule" : "Add scoring rule"}
      description="Configure deterministic point adjustments evaluated for every lead (clamped 0–100)."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="rule-name" className="text-sm font-medium text-foreground">
            Rule Name
          </label>
          <Input
            id="rule-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Has Company Email"
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="rule-type" className="text-sm font-medium text-foreground">
              Rule Type
            </label>
            <SelectField
              id="rule-type"
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as LeadScoringRuleType)}
            >
              <option value={LeadScoringRuleType.FieldPresent}>Field Present</option>
              <option value={LeadScoringRuleType.SourceEquals}>Source Equals</option>
              <option value={LeadScoringRuleType.ActivityCountGte}>Activity Count ≥</option>
              <option value={LeadScoringRuleType.EmailEngaged}>Email Engaged</option>
              <option value={LeadScoringRuleType.InactivityPenalty}>Inactivity Penalty</option>
            </SelectField>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="rule-points" className="text-sm font-medium text-foreground">
              Points (-100 to 100)
            </label>
            <Input
              id="rule-points"
              type="number"
              min={-100}
              max={100}
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              required
            />
          </div>
        </div>

        {ruleType === LeadScoringRuleType.FieldPresent ? (
          <div className="space-y-1.5">
            <label htmlFor="rule-field" className="text-sm font-medium text-foreground">
              Lead Field
            </label>
            <SelectField id="rule-field" value={field} onChange={(e) => setField(e.target.value)}>
              {SCORABLE_FIELDS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </SelectField>
          </div>
        ) : null}

        {ruleType === LeadScoringRuleType.SourceEquals ? (
          <div className="space-y-1.5">
            <label htmlFor="rule-source" className="text-sm font-medium text-foreground">
              Lead Source
            </label>
            <SelectField
              id="rule-source"
              value={source}
              onChange={(e) => setSource(e.target.value as LeadSource)}
            >
              {Object.values(LeadSource).map((src) => (
                <option key={src} value={src}>
                  {src.replaceAll("_", " ")}
                </option>
              ))}
            </SelectField>
          </div>
        ) : null}

        {ruleType === LeadScoringRuleType.ActivityCountGte ? (
          <div className="space-y-1.5">
            <label htmlFor="rule-min-activities" className="text-sm font-medium text-foreground">
              Minimum Activities
            </label>
            <Input
              id="rule-min-activities"
              type="number"
              min={1}
              max={1000}
              value={minActivities}
              onChange={(e) => setMinActivities(e.target.value)}
            />
          </div>
        ) : null}

        {ruleType === LeadScoringRuleType.EmailEngaged ? (
          <div className="space-y-1.5">
            <label htmlFor="rule-min-engagements" className="text-sm font-medium text-foreground">
              Minimum Email Engagements
            </label>
            <Input
              id="rule-min-engagements"
              type="number"
              min={1}
              max={100}
              value={minEngagements}
              onChange={(e) => setMinEngagements(e.target.value)}
            />
          </div>
        ) : null}

        {ruleType === LeadScoringRuleType.InactivityPenalty ? (
          <div className="space-y-1.5">
            <label htmlFor="rule-inactive-days" className="text-sm font-medium text-foreground">
              Inactive Days Threshold
            </label>
            <Input
              id="rule-inactive-days"
              type="number"
              min={1}
              max={365}
              value={inactiveDays}
              onChange={(e) => setInactiveDays(e.target.value)}
            />
          </div>
        ) : null}

        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-border"
          />
          <span>Rule is active</span>
        </label>

        {error ? (
          <p role="alert" className="text-xs font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : editingRule ? "Save Changes" : "Create Rule"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
