"use client";

import { useEffect, useMemo, useState } from "react";
import { useWinLossReasonsQuery } from "../../graphql/generated";
import { Button, ModalDialog, SelectField, Textarea } from "../ui";

interface WinLossModalProps {
  open: boolean;
  stageName: string;
  isWon: boolean;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: (winLossReasonId: string, winLossNote?: string) => void;
}

export function WinLossModal({
  open,
  stageName,
  isWon,
  submitting = false,
  onCancel,
  onConfirm,
}: WinLossModalProps) {
  const { data, loading } = useWinLossReasonsQuery({
    skip: !open,
    fetchPolicy: "cache-first",
  });

  const targetType = isWon ? "WON" : "LOST";
  const reasons = useMemo(
    () => (data?.winLossReasons ?? []).filter((r) => r.isActive && r.type === targetType),
    [data?.winLossReasons, targetType],
  );

  const [reasonId, setReasonId] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      setReasonId(reasons[0]?.id ?? "");
      setNote("");
    }
  }, [open, reasons]);

  const selectedReasonId = reasonId || reasons[0]?.id || "";

  return (
    <ModalDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
      title={isWon ? `Close Deal as Won (${stageName})` : `Close Deal as Lost (${stageName})`}
      description="Select a standardized reason before closing this deal."
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!selectedReasonId) return;
          onConfirm(selectedReasonId, note.trim() || undefined);
        }}
      >
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-foreground">
            {isWon ? "Win Reason" : "Loss Reason"}
          </span>
          <SelectField
            value={selectedReasonId}
            onChange={(e) => setReasonId(e.target.value)}
            disabled={loading || reasons.length === 0}
            required
          >
            {reasons.length === 0 ? (
              <option value="">
                {loading ? "Loading reasons..." : `No active ${targetType} reasons configured`}
              </option>
            ) : (
              reasons.map((reason) => (
                <option key={reason.id} value={reason.id}>
                  {reason.label}
                </option>
              ))
            )}
          </SelectField>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-foreground">Closing Note (optional)</span>
          <Textarea
            placeholder="Add context on pricing, competitor, or next steps..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
          />
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={isWon ? "primary" : "destructive"}
            disabled={!selectedReasonId || submitting}
          >
            {submitting ? "Saving..." : isWon ? "Mark Closed Won" : "Mark Closed Lost"}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
