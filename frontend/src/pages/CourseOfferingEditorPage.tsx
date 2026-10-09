import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FloatingAlert } from "@/components/FloatingAlert";
import { SectionCard } from "@/components/SectionCard";
import { useAuth } from "@/hooks/useAuth";
import { ADMIN_OFFERINGS_ROUTE } from "@/lib/navigation";
import {
  fetchCourseOffering,
  publishCourseOffering,
  unpublishCourseOffering,
  deleteCourseOffering,
  deleteSlotGroup,
  CourseOfferingForm,
  SlotGroupList,
  SlotGroupForm,
} from "@/features/course-offerings";
import type {
  CourseOffering,
  SlotGroup,
  SlotGroupInput,
} from "@/features/course-offerings/types";

export function CourseOfferingEditorPage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const navigate = useNavigate();
  const { token } = useAuth();
  const isEditing = !!offeringId;

  const [offering, setOffering] = useState<CourseOffering | null>(null);
  const [slots, setSlots] = useState<SlotGroup[]>([]);
  const [draftSlots, setDraftSlots] = useState<SlotGroupInput[]>([]);
  const [loading, setLoading] = useState(isEditing);
  const [editingSlot, setEditingSlot] = useState<SlotGroup | null>(null);
  const [showSlotForm, setShowSlotForm] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  /** What the open confirm dialog will delete: the offering or one slot id. */
  const [pendingDelete, setPendingDelete] = useState<
    { kind: "offering" } | { kind: "slot"; slotId: string } | null
  >(null);

  const loadData = React.useCallback(async () => {
    if (!token || !offeringId) return;
    try {
      const offeringData = await fetchCourseOffering(token, offeringId);
      setOffering(offeringData);
      setSlots(offeringData.slots || []);
    } finally {
      setLoading(false);
    }
  }, [token, offeringId]);

  useEffect(() => {
    if (!token || !isEditing) return;
    void loadData();
  }, [token, isEditing, loadData]);

  const handlePublishToggle = async () => {
    if (!token || !offering) return;
    setPublishing(true);
    setActionError(null);
    setSuccessMessage(null);
    const id = offering.id || (offering as unknown as Record<string, string>)._id;
    const isCurrentlyPublished = offering.publicationStatus === "PUBLISHED";
    try {
      if (isCurrentlyPublished) {
        await unpublishCourseOffering(token, id);
        setSuccessMessage("Offering unpublished successfully.");
      } else {
        await publishCourseOffering(token, id);
        setSuccessMessage(
          "Offering published successfully. It is now active for schedules."
        );
      }
      setOffering((prev) =>
        prev
          ? {
              ...prev,
              publicationStatus: isCurrentlyPublished
                ? "UNPUBLISHED"
                : "PUBLISHED",
            }
          : null
      );
      await loadData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to change publication status";
      setActionError(msg);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteOffering = async () => {
    if (!token || !offering) return;
    setActionError(null);
    setSuccessMessage(null);
    const id = offering.id || (offering as unknown as Record<string, string>)._id;
    try {
      await deleteCourseOffering(token, id);
      navigate(ADMIN_OFFERINGS_ROUTE);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to delete offering";
      setActionError(msg);
    } finally {
      setPendingDelete(null);
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    if (!token || !offeringId) return;
    setActionError(null);
    setSuccessMessage(null);
    try {
      await deleteSlotGroup(token, offeringId, slotId);
      setSuccessMessage("Slot deleted successfully.");
      await loadData();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to delete slot";
      setActionError(msg);
    } finally {
      setPendingDelete(null);
    }
  };

  const handleDraftDeleteSlot = (slotId: string) => {
    setDraftSlots((prev) =>
      prev.filter((_, idx) => `draft-${idx}` !== slotId)
    );
  };

  if (loading) {
    return <p>Loading...</p>;
  }

  const formKey = offering
    ? offering.id || (offering as unknown as Record<string, string>)._id
    : "new";

  const displaySlots: readonly SlotGroup[] = isEditing
    ? slots
    : draftSlots.map(
        (d, idx) =>
          ({
            ...d,
            id: `draft-${idx}`,
            assignedCount: 0,
          }) as unknown as SlotGroup
      );

  return (
    <div className="space-y-8">
      <PageHeader
        title={
          isEditing
            ? offering
              ? `Edit Offering: ${offering.course?.code || ""} (${offering.publicationStatus})`
              : "Edit Course Offering"
            : "New Course Offering"
        }
        backHref={ADMIN_OFFERINGS_ROUTE}
        action={
          isEditing &&
          offering && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handlePublishToggle}
                disabled={publishing}
              >
                {publishing
                  ? "Updating..."
                  : offering.publicationStatus === "PUBLISHED"
                    ? "Unpublish Offering"
                    : "Publish Offering"}
              </Button>
              <Button
                variant="destructive"
                onClick={() => setPendingDelete({ kind: "offering" })}
              >
                Delete Offering
              </Button>
            </div>
          )
        }
      />

      {successMessage && (
        <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-lg text-sm transition-all animate-in fade-in">
          <span>{successMessage}</span>
          <button
            type="button"
            className="text-green-800/60 hover:text-green-800 dark:text-green-200/60 dark:hover:text-green-200 text-xs font-bold ml-2"
            onClick={() => setSuccessMessage(null)}
          >
            ✕
          </button>
        </div>
      )}

      <FloatingAlert
        message={actionError}
        onDismiss={() => setActionError(null)}
        autoDismissMs={6000}
      />

      <CourseOfferingForm
        key={formKey}
        offering={offering || undefined}
        doneHref={ADMIN_OFFERINGS_ROUTE}
        draftSlots={draftSlots}
      />

      <SectionCard
        title="Available Slots"
        aside={
          !showSlotForm ? (
            <Button
              onClick={() => {
                setEditingSlot(null);
                setShowSlotForm(true);
              }}
            >
              + Add Slot
            </Button>
          ) : undefined
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            {isEditing
              ? "Configure available slots (Lecture, Tutorial, Lab) with day, time, room, and capacity. The coordinator will assign student groups to these slots."
              : "You can configure available slots now before creating the offering, or add them at any time after creation. All slots configured here will be saved when you click Create Offering."}
          </p>

          {showSlotForm && (
            <div className="p-4 border rounded-lg bg-muted/20">
              <h3 className="font-semibold mb-4">
                {editingSlot ? "Edit Slot" : "New Slot"}
              </h3>
              <SlotGroupForm
                offeringId={offeringId}
                slot={editingSlot || undefined}
                onDone={(savedInput) => {
                  if (!isEditing && savedInput) {
                    if (editingSlot) {
                      const draftIdx = parseInt(
                        (editingSlot.id || "").replace("draft-", ""),
                        10
                      );
                      if (!isNaN(draftIdx)) {
                        setDraftSlots((prev) =>
                          prev.map((s, idx) =>
                            idx === draftIdx ? savedInput : s
                          )
                        );
                      } else {
                        setDraftSlots((prev) => [...prev, savedInput]);
                      }
                    } else {
                      setDraftSlots((prev) => [...prev, savedInput]);
                    }
                  }
                  setShowSlotForm(false);
                  setEditingSlot(null);
                  if (isEditing) void loadData();
                }}
                onCancel={() => {
                  setShowSlotForm(false);
                  setEditingSlot(null);
                }}
              />
            </div>
          )}

          {!showSlotForm && displaySlots.length > 0 && (
            <SlotGroupList
              slots={displaySlots}
              onEdit={(s) => {
                setEditingSlot(s);
                setShowSlotForm(true);
              }}
              onDelete={
                isEditing
                  ? (slotId) => setPendingDelete({ kind: "slot", slotId })
                  : handleDraftDeleteSlot
              }
            />
          )}

          {!showSlotForm && displaySlots.length === 0 && (
            <p className="text-muted-foreground text-sm italic">
              No slots have been added yet. Click &ldquo;+ Add Slot&rdquo; to
              configure available slots for this offering.
            </p>
          )}
        </div>
      </SectionCard>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={
          pendingDelete?.kind === "slot" ? "Delete slot?" : "Delete offering?"
        }
        description={
          pendingDelete?.kind === "slot"
            ? "This slot will be removed from the offering."
            : "This offering will be deleted. It will fail if any slot has assigned students."
        }
        confirmLabel={
          pendingDelete?.kind === "slot" ? "Delete slot" : "Delete offering"
        }
        onConfirm={() =>
          pendingDelete?.kind === "slot"
            ? void handleDeleteSlot(pendingDelete.slotId)
            : void handleDeleteOffering()
        }
      />
    </div>
  );
}
