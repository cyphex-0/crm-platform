"use client";

import { Bookmark, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  type SavedViewEntityType,
  useCreateSavedViewMutation,
  useDeleteSavedViewMutation,
  useSavedViewsQuery,
  type SavedViewsQuery,
} from "../../graphql/generated";
import { Permission, hasPermission } from "../../lib/permissions";
import { useAuth } from "../../providers/auth-provider";
import { useToast } from "../../providers/toast-provider";
import { Badge, Button, Input, ModalDialog, SelectField } from "../ui";

export type SavedViewItem = SavedViewsQuery["savedViews"][number];

interface SavedViewsBarProps {
  entityType: SavedViewEntityType;
  currentSearch: string;
  onApplyView: (view: SavedViewItem | null) => void;
}

export function SavedViewsBar({
  entityType,
  currentSearch,
  onApplyView,
}: SavedViewsBarProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canShare = user ? hasPermission(user.role, Permission.SAVED_VIEWS_SHARE) : false;
  const [selectedId, setSelectedId] = useState<string>("");
  const [saveOpen, setSaveOpen] = useState(false);
  const [viewName, setViewName] = useState("");
  const [isShared, setIsShared] = useState(false);

  const { data, loading } = useSavedViewsQuery({
    variables: { entityType },
  });
  const [createSavedView, { loading: creating }] = useCreateSavedViewMutation();
  const [deleteSavedView, { loading: deleting }] = useDeleteSavedViewMutation();

  const views = data?.savedViews ?? [];
  const selectedView = views.find((v) => v.id === selectedId) ?? null;

  const handleSelectChange = (value: string) => {
    setSelectedId(value);
    const matched = views.find((v) => v.id === value) ?? null;
    onApplyView(matched);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = viewName.trim();
    if (!trimmed) return;
    try {
      const res = await createSavedView({
        variables: {
          input: {
            entityType,
            name: trimmed,
            filtersJson: currentSearch.trim() ? { search: currentSearch.trim() } : {},
            sortJson: { field: "createdAt", direction: "desc" },
            isShared: canShare ? isShared : false,
          },
        },
        refetchQueries: ["SavedViews"],
      });
      const created = res.data?.createSavedView;
      if (created) {
        setSelectedId(created.id);
      }
      setViewName("");
      setIsShared(false);
      setSaveOpen(false);
      showToast({ title: "Saved view created", variant: "success" });
    } catch (err) {
      showToast({
        title: "Failed to save view",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDelete = async () => {
    if (!selectedView || selectedView.isSystemPreset) return;
    try {
      await deleteSavedView({
        variables: { id: selectedView.id },
        refetchQueries: ["SavedViews"],
      });
      setSelectedId("");
      onApplyView(null);
      showToast({ title: "Saved view deleted", variant: "success" });
    } catch (err) {
      showToast({
        title: "Failed to delete saved view",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const canDeleteSelected =
    Boolean(selectedView) &&
    !selectedView?.isSystemPreset &&
    selectedView?.createdById === user?.id;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-2">
        <Bookmark className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <SelectField
          aria-label="Saved view"
          value={selectedId}
          onChange={(e) => handleSelectChange(e.target.value)}
          disabled={loading}
          className="min-w-[180px]"
        >
          <option value="">All records (Default)</option>
          {views.map((view) => (
            <option key={view.id} value={view.id}>
              {view.name}
              {view.isSystemPreset ? " (Preset)" : view.isShared ? " (Shared)" : ""}
            </option>
          ))}
        </SelectField>
      </div>

      {selectedView ? (
        <Badge variant={selectedView.isSystemPreset ? "primary" : "neutral"}>
          {selectedView.isSystemPreset ? "Preset" : selectedView.isShared ? "Shared" : "Personal"}
        </Badge>
      ) : null}

      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setSaveOpen(true)}
        aria-label="Save current view"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Save View</span>
      </Button>

      {canDeleteSelected ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={deleting}
          onClick={() => void handleDelete()}
          aria-label="Delete selected saved view"
        >
          <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
        </Button>
      ) : null}

      <ModalDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        title="Save Current View"
        description="Save your active search and filter configuration for quick reuse."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="saved-view-name" className="text-xs font-medium text-foreground">
              View name
            </label>
            <Input
              id="saved-view-name"
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              placeholder="e.g. Key Enterprise Accounts"
              required
            />
          </div>
          {canShare ? (
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={isShared}
                onChange={(e) => setIsShared(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <span>Share with entire organization</span>
            </label>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating || !viewName.trim()}>
              {creating ? "Saving..." : "Save View"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
