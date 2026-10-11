import React, { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { fetchTerms } from "@/features/academic-terms/api";
import type { AcademicTerm } from "@/features/academic-terms/types";
import { fetchCourses } from "@/features/course-catalogue/api";
import type { CatalogueCourse } from "@/features/course-catalogue/types";
import {
  fetchCourseOffering,
  publishCourseOffering,
  unpublishCourseOffering,
  deleteCourseOffering,
  deleteSlotGroup,
  fetchInstructors,
  CourseOfferingForm,
  SlotGroupList,
  SlotGroupForm,
  type InstructorOption,
} from "@/features/course-offerings";
import type {
  CourseOffering,
  PublicationStatus,
  SlotGroup,
  SlotGroupInput,
} from "@/features/course-offerings/types";
import { useAuth } from "@/hooks/useAuth";
import { useClientPagination } from "@/hooks/useClientPagination";
import { ADMIN_OFFERINGS_ROUTE } from "@/lib/navigation";

export function CourseOfferingEditorPage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { token } = useAuth();
  const isEditing = !!offeringId;

  const termQuery = searchParams.get("term") || "";

  const [offering, setOffering] = useState<CourseOffering | null>(null);
  const [draftPublicationStatus, setDraftPublicationStatus] =
    useState<PublicationStatus>("UNPUBLISHED");
  const [slots, setSlots] = useState<SlotGroup[]>([]);
  const [draftSlots, setDraftSlots] = useState<SlotGroupInput[]>([]);
  const [availableCourses, setAvailableCourses] = useState<CatalogueCourse[]>([]);
  const [availableTerms, setAvailableTerms] = useState<AcademicTerm[]>([]);
  const [availableInstructors, setAvailableInstructors] = useState<InstructorOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingSlot, setEditingSlot] = useState<SlotGroup | null>(null);
  const [showSlotForm, setShowSlotForm] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [isSavingOffering, setIsSavingOffering] = useState(false);
  const [isSavingSlot, setIsSavingSlot] = useState(false);

  /** What the open confirm dialog will delete: the offering or one slot id. */
  const [pendingDelete, setPendingDelete] = useState<
    { kind: "offering" } | { kind: "slot"; slotId: string } | null
  >(null);

  // Determine back navigation link that preserves the term
  const offeringTermId = offering?.term
    ? offering.term.id || (offering.term as unknown as Record<string, string>)._id
    : "";
  const effectiveTerm = termQuery || offeringTermId;
  const backHref = effectiveTerm
    ? `${ADMIN_OFFERINGS_ROUTE}?term=${effectiveTerm}`
    : ADMIN_OFFERINGS_ROUTE;

  useEffect(() => {
    if (!token) return;
    let isCancelled = false;

    Promise.all([
      fetchCourses(token, "limit=100&availability=AVAILABLE"),
      fetchTerms(token),
      fetchInstructors(token).catch(() => [] as InstructorOption[]),
      isEditing && offeringId
        ? fetchCourseOffering(token, offeringId)
        : Promise.resolve(null),
    ])
      .then(([coursesPage, termsData, instructorsData, offeringData]) => {
        if (isCancelled) return;
        const sortedCourses = (coursesPage.items || []).slice().sort((a, b) =>
          a.code.localeCompare(b.code, undefined, { numeric: true })
        );
        setAvailableCourses(sortedCourses);
        setAvailableTerms(termsData || []);
        setAvailableInstructors(instructorsData || []);

        if (offeringData) {
          setOffering(offeringData);
          setSlots(offeringData.slots || []);
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!isCancelled) {
          const msg = err instanceof Error ? err.message : "Failed to load data";
          toast.error(msg);
          setLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [token, isEditing, offeringId]);

  const reloadSlotsOnly = async () => {
    if (!token || !offeringId) return;
    try {
      const updated = await fetchCourseOffering(token, offeringId);
      setOffering(updated);
      setSlots(updated.slots || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to refresh slots";
      toast.error(msg);
    }
  };

  const handlePublishToggle = async () => {
    if (!isEditing) {
      setDraftPublicationStatus((prev) => {
        const next = prev === "PUBLISHED" ? "UNPUBLISHED" : "PUBLISHED";
        if (next === "PUBLISHED") {
          toast.success(
            "Offering set to Published. It will be active immediately upon creation."
          );
        } else {
          toast.info("Offering set to Unpublished.");
        }
        return next;
      });
      return;
    }

    if (!token || !offering) return;
    setPublishing(true);
    const id = offering.id || (offering as unknown as Record<string, string>)._id;
    const isCurrentlyPublished = offering.publicationStatus === "PUBLISHED";
    try {
      if (isCurrentlyPublished) {
        await unpublishCourseOffering(token, id);
        toast.success("Offering unpublished successfully.");
      } else {
        await publishCourseOffering(token, id);
        toast.success(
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
      await reloadSlotsOnly();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to change publication status";
      toast.error(msg);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteOffering = async () => {
    if (!token || !offering) return;
    const id = offering.id || (offering as unknown as Record<string, string>)._id;
    try {
      await deleteCourseOffering(token, id);
      toast.success("Course offering deleted successfully.");
      navigate(backHref);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to delete offering";
      toast.error(msg);
    } finally {
      setPendingDelete(null);
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    if (!token || !offeringId) return;
    try {
      await deleteSlotGroup(token, offeringId, slotId);
      toast.success("Slot deleted successfully.");
      await reloadSlotsOnly();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to delete slot";
      toast.error(msg);
    } finally {
      setPendingDelete(null);
    }
  };

  const handleDraftDeleteSlot = (slotId: string) => {
    setDraftSlots((prev) =>
      prev.filter((_, idx) => `draft-${idx}` !== slotId)
    );
    toast.success("Draft slot removed.");
  };

  const displaySlots: readonly SlotGroup[] = isEditing
    ? slots
    : draftSlots.map(
        (d, idx) =>
          ({
            ...d,
            id: `draft-${idx}`,
            assignedCount: 0,
            remainingCapacity: d.maxCapacity,
          }) as unknown as SlotGroup
      );

  const {
    pageItems: paginatedSlots,
    meta: slotPaginationMeta,
    setPage: setSlotPage,
    setPageSize: setSlotPageSize,
  } = useClientPagination(displaySlots, 5);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        Loading offering details...
      </div>
    );
  }

  const formKey = offering
    ? offering.id || (offering as unknown as Record<string, string>)._id
    : "new";

  const effectivePublicationStatus: PublicationStatus = isEditing
    ? offering?.publicationStatus || "UNPUBLISHED"
    : draftPublicationStatus;

  return (
    <div className="flex min-h-0 flex-col gap-6">
      <PageHeader
        title={
          isEditing
            ? offering
              ? `Edit Offering: ${offering.course?.code || ""}`
              : "Edit Course Offering"
            : "New Course Offering"
        }
        backHref={backHref}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill
              tone={
                effectivePublicationStatus === "PUBLISHED"
                  ? "published"
                  : "unpublished"
              }
            >
              {effectivePublicationStatus === "PUBLISHED"
                ? "Published"
                : "Unpublished"}
            </StatusPill>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(backHref)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handlePublishToggle}
              disabled={publishing}
              className={
                effectivePublicationStatus === "PUBLISHED"
                  ? "bg-pill-urgent text-pill-urgent-foreground hover:opacity-90 border border-border font-medium"
                  : "bg-pill text-pill-foreground hover:opacity-90 border border-border font-medium"
              }
            >
              {publishing
                ? "Updating..."
                : effectivePublicationStatus === "PUBLISHED"
                  ? "Unpublish Offering"
                  : "Publish Offering"}
            </Button>
            {isEditing && offering && (
              <Button
                variant="destructive"
                onClick={() => setPendingDelete({ kind: "offering" })}
              >
                Delete Offering
              </Button>
            )}
            <Button
              form="course-offering-form"
              type="submit"
              disabled={isSavingOffering}
            >
              {isSavingOffering
                ? "Saving..."
                : isEditing
                  ? "Save Offering Changes"
                  : "Create Offering"}
            </Button>
          </div>
        }
      />

      <CourseOfferingForm
        key={formKey}
        offering={offering || undefined}
        doneHref={backHref}
        draftSlots={draftSlots}
        availableCourses={availableCourses}
        availableTerms={availableTerms}
        availableInstructors={availableInstructors}
        defaultTermId={effectiveTerm}
        publicationStatus={effectivePublicationStatus}
        onSavingChange={setIsSavingOffering}
      />

      <ListPanel
        title="Available Timetable Slots"
        aside={
          showSlotForm ? (
            <div className="flex items-center gap-2">
              <Button
                form="slot-group-form"
                type="submit"
                disabled={isSavingSlot}
              >
                {isSavingSlot
                  ? "Saving..."
                  : editingSlot
                    ? "Update Slot"
                    : "Add Slot"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingSlot}
                onClick={() => {
                  setShowSlotForm(false);
                  setEditingSlot(null);
                }}
              >
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              onClick={() => {
                setEditingSlot(null);
                setShowSlotForm(true);
              }}
            >
              + Add Slot
            </Button>
          )
        }
        footer={
          displaySlots.length > 0 ? (
            <Pagination
              meta={slotPaginationMeta}
              onPageChange={setSlotPage}
              onPageSizeChange={setSlotPageSize}
            />
          ) : undefined
        }
      >
        {showSlotForm && (
          <div className="p-4 border-b border-border bg-card">
            <h3 className="font-semibold text-sm mb-3">
              {editingSlot ? "Edit Slot" : "Add Timetable Slot"}
            </h3>
            <SlotGroupForm
              formId="slot-group-form"
              hideActions
              onSavingChange={setIsSavingSlot}
              offeringId={offeringId}
              slot={editingSlot || undefined}
              onDone={(savedDraft) => {
                setShowSlotForm(false);
                setEditingSlot(null);
                if (isEditing) {
                  void reloadSlotsOnly();
                } else if (savedDraft) {
                  if (editingSlot && editingSlot.id.startsWith("draft-")) {
                    const idx = parseInt(
                      editingSlot.id.replace("draft-", ""),
                      10
                    );
                    setDraftSlots((prev) => {
                      const updated = [...prev];
                      updated[idx] = savedDraft;
                      return updated;
                    });
                    toast.success("Draft slot updated.");
                  } else {
                    setDraftSlots((prev) => [...prev, savedDraft]);
                    toast.success("Draft slot added.");
                  }
                }
              }}
              onCancel={() => {
                setShowSlotForm(false);
                setEditingSlot(null);
              }}
            />
          </div>
        )}

        <SlotGroupList
          slots={paginatedSlots}
          onEdit={(slot) => {
            setEditingSlot(slot);
            setShowSlotForm(true);
          }}
          onDelete={(slotId) => {
            if (isEditing) {
              setPendingDelete({ kind: "slot", slotId });
            } else {
              handleDraftDeleteSlot(slotId);
            }
          }}
        />
      </ListPanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={
          pendingDelete?.kind === "offering"
            ? "Delete Course Offering?"
            : "Delete Timetable Slot?"
        }
        description={
          pendingDelete?.kind === "offering"
            ? `Are you sure you want to delete the offering for ${offering?.course?.code || "this course"}? This action cannot be undone.`
            : "Are you sure you want to delete this slot? Slots with assigned students cannot be deleted."
        }
        confirmLabel="Delete"
        isDestructive
        onConfirm={() => {
          if (pendingDelete?.kind === "offering") {
            void handleDeleteOffering();
          } else if (pendingDelete?.kind === "slot") {
            void handleDeleteSlot(pendingDelete.slotId);
          }
        }}
      />
    </div>
  );
}
