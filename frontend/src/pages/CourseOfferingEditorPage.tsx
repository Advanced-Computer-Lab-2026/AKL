import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/Alert";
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
import type { CourseOffering, SlotGroup } from "@/features/course-offerings/types";

export function CourseOfferingEditorPage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const navigate = useNavigate();
  const { token } = useAuth();
  const isEditing = !!offeringId;

  const [offering, setOffering] = useState<CourseOffering | null>(null);
  const [slots, setSlots] = useState<SlotGroup[]>([]);
  const [loading, setLoading] = useState(isEditing);
  const [editingSlot, setEditingSlot] = useState<SlotGroup | null>(null);
  const [showSlotForm, setShowSlotForm] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
    const id = offering.id || (offering as Record<string, string>)._id;
    const isCurrentlyPublished = offering.publicationStatus === "PUBLISHED";
    try {
      if (isCurrentlyPublished) {
        await unpublishCourseOffering(token, id);
        setSuccessMessage("Offering unpublished successfully.");
      } else {
        await publishCourseOffering(token, id);
        setSuccessMessage("Offering published successfully. It is now active for schedules.");
      }
      setOffering((prev) => (prev ? {
        ...prev,
        publicationStatus: isCurrentlyPublished ? "UNPUBLISHED" : "PUBLISHED",
      } : null));
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to change publication status";
      setActionError(msg);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteOffering = async () => {
    if (!token || !offering) return;
    setActionError(null);
    setSuccessMessage(null);
    const id = offering.id || (offering as Record<string, string>)._id;
    if (confirm("Are you sure you want to delete this offering? It will fail if there are any slots with assigned students.")) {
      try {
        await deleteCourseOffering(token, id);
        navigate(ADMIN_OFFERINGS_ROUTE);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Failed to delete offering";
        setActionError(msg);
      }
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    if (!token || !offeringId) return;
    setActionError(null);
    setSuccessMessage(null);
    if (confirm("Are you sure you want to delete this slot?")) {
      try {
        await deleteSlotGroup(token, offeringId, slotId);
        setSuccessMessage("Slot deleted successfully.");
        await loadData();
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Failed to delete slot";
        setActionError(msg);
      }
    }
  };

  if (loading) {
    return <p>Loading...</p>;
  }

  const formKey = offering ? (offering.id || (offering as Record<string, string>)._id) : "new";

  return (
    <div className="space-y-8">
      <PageHeader 
        title={isEditing ? (
          offering ? `Edit Offering: ${offering.course?.code || ""} (${offering.publicationStatus})` : "Edit Course Offering"
        ) : "New Course Offering"} 
        backHref={ADMIN_OFFERINGS_ROUTE}
        action={
          isEditing && offering && (
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                onClick={handlePublishToggle}
                disabled={publishing}
              >
                {publishing ? "Updating..." : offering.publicationStatus === "PUBLISHED" ? "Unpublish Offering" : "Publish Offering"}
              </Button>
              <Button 
                variant="destructive" 
                onClick={handleDeleteOffering}
              >
                Delete Offering
              </Button>
            </div>
          )
        }
      />

      {successMessage && (
        <div className="p-3 bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 rounded-lg text-sm">
          {successMessage}
        </div>
      )}

      {actionError && <Alert>{actionError}</Alert>}

      <CourseOfferingForm key={formKey} offering={offering || undefined} doneHref={ADMIN_OFFERINGS_ROUTE} />

      {isEditing && offering && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Slot Groups</h2>
            {!showSlotForm && (
              <Button onClick={() => {
                setEditingSlot(null);
                setShowSlotForm(true);
              }}>Add Slot</Button>
            )}
          </div>
          
          {showSlotForm && (
            <div className="p-4 border rounded-lg bg-muted/20">
              <h3 className="font-semibold mb-4">{editingSlot ? "Edit Slot" : "New Slot"}</h3>
              <SlotGroupForm 
                offeringId={offeringId}
                slot={editingSlot || undefined}
                onDone={() => {
                  setShowSlotForm(false);
                  setEditingSlot(null);
                  void loadData();
                }}
                onCancel={() => {
                  setShowSlotForm(false);
                  setEditingSlot(null);
                }}
              />
            </div>
          )}

          {!showSlotForm && slots.length > 0 && (
            <SlotGroupList 
              slots={slots}
              onEdit={(s) => {
                setEditingSlot(s);
                setShowSlotForm(true);
              }}
              onDelete={handleDeleteSlot}
            />
          )}

          {!showSlotForm && slots.length === 0 && (
            <p className="text-muted-foreground text-sm italic">No slots have been added yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
