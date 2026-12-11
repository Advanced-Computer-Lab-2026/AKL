import { Users } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { formatTerm } from "@/lib/terms";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { Select } from "@/components/ui/select";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import type { AcademicTerm } from "@/features/academic-terms/types";
import type { CatalogueCourse } from "@/features/course-catalogue/types";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { MAJORS, MAJOR_LABEL } from "@/lib/academic-enums";
import { ADMIN_OFFERINGS_ROUTE } from "@/lib/navigation";

import {
  createCourseOffering,
  updateCourseOffering,
  publishCourseOffering,
  createSlotGroup,
  type InstructorOption,
} from "../api";
import type {
  CourseOffering,
  CourseOfferingInput,
  EligibleGroup,
  PublicationStatus,
  SlotGroupInput,
} from "../types";

interface CourseOfferingFormProps {
  offering?: CourseOffering;
  doneHref: string;
  draftSlots?: SlotGroupInput[];
  availableCourses: CatalogueCourse[];
  availableTerms: AcademicTerm[];
  availableInstructors: InstructorOption[];
  defaultTermId?: string;
  publicationStatus?: PublicationStatus;
  onSavingChange?: (saving: boolean) => void;
  onTogglePublish?: () => void;
  isPublishing?: boolean;
}

export function CourseOfferingForm({
  offering,
  doneHref,
  draftSlots = [],
  availableCourses,
  availableTerms,
  availableInstructors,
  defaultTermId,
  publicationStatus,
  onSavingChange,
  onTogglePublish,
  isPublishing,
}: CourseOfferingFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const isEditing = !!offering;

  // Safely extract initial IDs
  const initialCourseId = offering?.course
    ? offering.course.id ||
      (offering.course as unknown as Record<string, string>)._id
    : "";
  const initialTermId = offering?.term
    ? offering.term.id ||
      (offering.term as unknown as Record<string, string>)._id
    : defaultTermId || (availableTerms[0]?.id ?? "");

  const [course, setCourse] = useState(initialCourseId);
  const [courseCodeSearch, setCourseCodeSearch] = useState(
    offering?.course?.code || "",
  );
  const [courseNameSearch, setCourseNameSearch] = useState(
    offering?.course?.name || "",
  );
  const [isCodeDropdownOpen, setIsCodeDropdownOpen] = useState(false);
  const [isNameDropdownOpen, setIsNameDropdownOpen] = useState(false);
  const codeDropdownRef = useRef<HTMLDivElement>(null);
  const nameDropdownRef = useRef<HTMLDivElement>(null);

  const [term, setTerm] = useState(initialTermId);

  // Instructor search state
  const [instructorSearch, setInstructorSearch] = useState("");
  const [isInstructorDropdownOpen, setIsInstructorDropdownOpen] =
    useState(false);
  const instructorContainerRef = useRef<HTMLDivElement>(null);
  const instructorInputRef = useRef<HTMLInputElement>(null);

  const initialInstructorIds = (offering?.instructors || [])
    .map((i) => i.id || (i as unknown as Record<string, string>)._id)
    .filter(Boolean);
  const [selectedInstructorIds, setSelectedInstructorIds] =
    useState<string[]>(initialInstructorIds);

  const initialEligibleGroups = (offering?.eligibleGroups || []).filter(
    (g, idx, arr) => {
      if (g.semester < 5) {
        return idx === arr.findIndex((x) => x.semester === g.semester);
      }
      return true;
    },
  );

  const [eligibleGroups, setEligibleGroups] = useState<EligibleGroup[]>(
    initialEligibleGroups,
  );

  const { isSaving, submit, reset } = useFormSubmit();

  useEffect(() => {
    onSavingChange?.(isSaving);
  }, [isSaving, onSavingChange]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: Event) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        codeDropdownRef.current &&
        !codeDropdownRef.current.contains(target)
      ) {
        setIsCodeDropdownOpen(false);
      }
      if (
        nameDropdownRef.current &&
        !nameDropdownRef.current.contains(target)
      ) {
        setIsNameDropdownOpen(false);
      }
      if (
        instructorContainerRef.current &&
        !instructorContainerRef.current.contains(target)
      ) {
        setIsInstructorDropdownOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleClickOutside, true);
    document.addEventListener("mousedown", handleClickOutside, true);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside, true);
      document.removeEventListener("mousedown", handleClickOutside, true);
    };
  }, []);

  // Filter courses by code
  const filteredCoursesByCode = useMemo(() => {
    if (!courseCodeSearch.trim()) return availableCourses;
    const q = courseCodeSearch.toLowerCase().trim();
    return availableCourses.filter(
      (c) =>
        c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
    );
  }, [availableCourses, courseCodeSearch]);

  // Filter courses by name
  const filteredCoursesByName = useMemo(() => {
    if (!courseNameSearch.trim()) return availableCourses;
    const q = courseNameSearch.toLowerCase().trim();
    return availableCourses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q),
    );
  }, [availableCourses, courseNameSearch]);

  const selectCourse = (c: CatalogueCourse) => {
    reset();
    const id = c.id || (c as unknown as Record<string, string>)._id;
    setCourse(id);
    setCourseCodeSearch(c.code);
    setCourseNameSearch(c.name);
    setIsCodeDropdownOpen(false);
    setIsNameDropdownOpen(false);
  };

  const handleClearCourse = () => {
    reset();
    setCourse("");
    setCourseCodeSearch("");
    setCourseNameSearch("");
  };

  // Filter instructors (only unselected ones)
  const filteredInstructors = useMemo(() => {
    const unselected = availableInstructors.filter(
      (inst) => !selectedInstructorIds.includes(inst.id || inst._id || ""),
    );
    if (!instructorSearch.trim()) return unselected;
    const q = instructorSearch.toLowerCase().trim();
    return unselected.filter(
      (inst) =>
        inst.fullName.toLowerCase().includes(q) ||
        (inst.email && inst.email.toLowerCase().includes(q)),
    );
  }, [availableInstructors, selectedInstructorIds, instructorSearch]);

  const handleAddInstructor = (instId: string) => {
    reset();
    setSelectedInstructorIds((prev) => [...prev, instId]);
    setInstructorSearch("");
    // Keep input focused and dropdown open so user can immediately add another instructor
    setTimeout(() => {
      instructorInputRef.current?.focus();
      setIsInstructorDropdownOpen(true);
    }, 0);
  };

  const handleRemoveInstructor = (instId: string) => {
    reset();
    setSelectedInstructorIds((prev) => prev.filter((id) => id !== instId));
  };

  const handleAddGroup = () => {
    reset();
    setEligibleGroups([...eligibleGroups, { major: "CS", semester: 1 }]);
  };

  const handleGroupChange = (
    index: number,
    field: keyof EligibleGroup,
    value: string | number,
  ) => {
    reset();
    const newGroups = [...eligibleGroups];
    newGroups[index] = { ...newGroups[index], [field]: value };
    setEligibleGroups(newGroups);
  };

  const handleRemoveGroup = (index: number) => {
    reset();
    const newGroups = [...eligibleGroups];
    newGroups.splice(index, 1);
    setEligibleGroups(newGroups);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!course) {
      toast.error("Choose a course from the suggestions.");
      return;
    }

    if (!term) {
      toast.error("Choose an academic term.");
      return;
    }

    // For semesters 1-4, students have not specialized; both CS and DMET are eligible
    const expandedGroups: EligibleGroup[] = [];
    for (const g of eligibleGroups) {
      if (g.semester < 5) {
        expandedGroups.push({ major: "CS", semester: g.semester });
        expandedGroups.push({ major: "DMET", semester: g.semester });
      } else {
        expandedGroups.push(g);
      }
    }
    const uniqueGroups = expandedGroups.filter(
      (g, index, self) =>
        index ===
        self.findIndex((t) => t.major === g.major && t.semester === g.semester),
    );

    const input: CourseOfferingInput = {
      course,
      term,
      instructors: selectedInstructorIds,
      eligibleGroups: uniqueGroups,
      ...(publicationStatus ? { publicationStatus } : {}),
    };

    void submit(async () => {
      try {
        if (isEditing) {
          const offeringId =
            offering.id || (offering as unknown as Record<string, string>)._id;
          await updateCourseOffering(token, offeringId, input);
          toast.success("Course offering updated.");
          navigate(doneHref);
        } else {
          const created = await createCourseOffering(token, input);
          const newId =
            created.id || (created as unknown as Record<string, string>)._id;
          // Save any draft slots configured before saving offering
          if (draftSlots && draftSlots.length > 0) {
            for (const s of draftSlots) {
              await createSlotGroup(token, newId, s);
            }
          }
          if (publicationStatus === "PUBLISHED") {
            await publishCourseOffering(token, newId).catch(() => {});
          }
          toast.success("Course offering created.");
          navigate(`${ADMIN_OFFERINGS_ROUTE}/${newId}?term=${term}`);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Failed to save offering.";
        toast.error(msg);
      }
    });
  };

  return (
    <form
      id="course-offering-form"
      onSubmit={handleSubmit}
      className="flex flex-col gap-6 w-full"
    >
      <button
        type="submit"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />
      {/* Unified SectionCard: Course & Term Selection (side-by-side and horizontally aligned) */}
      <SectionCard
        title="Course & Academic Term"
        aside={
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="size-4"
              checked={publicationStatus === "PUBLISHED"}
              disabled={isPublishing}
              onChange={() => onTogglePublish?.()}
            />
            {isPublishing ? "Updating..." : "Published"}
          </label>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Left Column: Course Selection (split into Code and Title inputs) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-foreground">
                Course Selection <span className="text-destructive">*</span>
              </label>
              {course && (
                <button
                  type="button"
                  onClick={handleClearCourse}
                  className="text-xs text-muted-foreground hover:text-foreground font-medium underline-offset-4 hover:underline"
                >
                  Clear Selection
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Course Code Input with dropdown suggestions */}
              <div
                className="relative flex flex-col gap-1"
                ref={codeDropdownRef}
              >
                <span className="text-xs text-muted-foreground font-medium">
                  Course Code
                </span>
                <input
                  type="text"
                  className="w-full border border-border p-2.5 rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring font-mono"
                  placeholder="e.g. CSEN 102"
                  autoComplete="off"
                  value={courseCodeSearch}
                  onChange={(e) => {
                    reset();
                    setCourseCodeSearch(e.target.value);
                    setIsCodeDropdownOpen(true);
                    if (!e.target.value.trim()) setCourse("");
                  }}
                  onFocus={() => setIsCodeDropdownOpen(true)}
                  onClick={() => setIsCodeDropdownOpen(true)}
                />

                {isCodeDropdownOpen && (
                  <div className="absolute top-[calc(100%+4px)] left-0 right-0 z-50 max-h-56 overflow-y-auto bg-popover border border-border rounded-lg shadow-lg">
                    {filteredCoursesByCode.length > 0 ? (
                      <ul className="divide-y divide-border/60">
                        {filteredCoursesByCode.map((c) => {
                          const cId =
                            c.id ||
                            (c as unknown as Record<string, string>)._id;
                          return (
                            <li
                              key={cId}
                              className="p-2.5 text-xs cursor-pointer hover:bg-accent hover:text-accent-foreground transition-colors"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectCourse(c);
                              }}
                            >
                              <div className="font-semibold font-mono text-primary">
                                {c.code}
                              </div>
                              <div className="text-muted-foreground truncate">
                                {c.name}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="p-3 text-xs text-muted-foreground">
                        No courses found matching &ldquo;{courseCodeSearch}
                        &rdquo;
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Course Title Input with dropdown suggestions */}
              <div
                className="relative flex flex-col gap-1"
                ref={nameDropdownRef}
              >
                <span className="text-xs text-muted-foreground font-medium">
                  Course Title
                </span>
                <input
                  type="text"
                  className="w-full border border-border p-2.5 rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="e.g. Computer Science"
                  autoComplete="off"
                  value={courseNameSearch}
                  onChange={(e) => {
                    reset();
                    setCourseNameSearch(e.target.value);
                    setIsNameDropdownOpen(true);
                    if (!e.target.value.trim()) setCourse("");
                  }}
                  onFocus={() => setIsNameDropdownOpen(true)}
                  onClick={() => setIsNameDropdownOpen(true)}
                />

                {isNameDropdownOpen && (
                  <div className="absolute top-[calc(100%+4px)] left-0 right-0 z-50 max-h-56 overflow-y-auto bg-popover border border-border rounded-lg shadow-lg">
                    {filteredCoursesByName.length > 0 ? (
                      <ul className="divide-y divide-border/60">
                        {filteredCoursesByName.map((c) => {
                          const cId =
                            c.id ||
                            (c as unknown as Record<string, string>)._id;
                          return (
                            <li
                              key={cId}
                              className="p-2.5 text-xs cursor-pointer hover:bg-accent hover:text-accent-foreground transition-colors"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectCourse(c);
                              }}
                            >
                              <div className="font-semibold text-primary truncate">
                                {c.name}
                              </div>
                              <div className="font-mono text-muted-foreground">
                                {c.code}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="p-3 text-xs text-muted-foreground">
                        No courses found matching &ldquo;{courseNameSearch}
                        &rdquo;
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Academic Term Selection */}
          <div className="space-y-3">
            <label
              className="text-sm font-semibold text-foreground block"
              htmlFor="offering-term-select"
            >
              Academic Term <span className="text-destructive">*</span>
            </label>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground font-medium">
                Target Term
              </span>
              <Select
                id="offering-term-select"
                className="w-full border border-border p-2.5 rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                value={term}
                onChange={(e) => {
                  reset();
                  setTerm(e.target.value);
                }}
                required
              >
                <option value="" disabled>
                  Select an academic term...
                </option>
                {availableTerms.map((t) => (
                  <option
                    key={t.id || (t as unknown as Record<string, string>)._id}
                    value={t.id || (t as unknown as Record<string, string>)._id}
                  >
                    {formatTerm(t)}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Row 2: Eligible Cohorts & Assigned Instructors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* Eligible Student Cohorts */}
        <SectionCard
          title="Eligible Student Cohorts"
          className="h-full flex flex-col justify-between"
          aside={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddGroup}
            >
              + Add Cohort
            </Button>
          }
        >
          <div className="flex flex-col justify-between h-full space-y-4">
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Define student semesters and majors permitted to enroll in this
                offering.
              </p>

              {eligibleGroups.length === 0 ? (
                <ListEmptyState
                  icon={Users}
                  message="No eligible cohorts added yet. Click “+ Add Cohort” to add one."
                  className="m-0"
                />
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {eligibleGroups.map((g, i) => (
                    <div
                      key={i}
                      className="flex gap-2 items-center bg-muted/30 p-2 rounded-lg border border-border"
                    >
                      {g.semester < 5 ? (
                        <div className="border border-border p-2 rounded flex-1 bg-muted/50 text-xs text-muted-foreground flex items-center font-medium">
                          General / Common (Sem 1-4)
                        </div>
                      ) : (
                        <Select
                          className="min-w-0 border border-border p-2 rounded text-sm flex-1 bg-background"
                          value={g.major}
                          onChange={(e) =>
                            handleGroupChange(i, "major", e.target.value)
                          }
                          required
                        >
                          {MAJORS.map((m) => (
                            <option key={m} value={m}>
                              {MAJOR_LABEL[m]}
                            </option>
                          ))}
                        </Select>
                      )}
                      <Select
                        className="border border-border p-2 rounded text-sm w-32 shrink-0 sm:w-36 bg-background"
                        value={g.semester}
                        onChange={(e) =>
                          handleGroupChange(
                            i,
                            "semester",
                            parseInt(e.target.value, 10),
                          )
                        }
                        required
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => (
                          <option key={sem} value={sem}>
                            Semester {sem}
                          </option>
                        ))}
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="shrink-0 text-destructive hover:bg-destructive/10 px-2"
                        onClick={() => handleRemoveGroup(i)}
                        title="Remove cohort"
                      >
                        ✕
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </SectionCard>

        {/* Assigned Instructors */}
        <SectionCard
          title="Assigned Instructors"
          className="h-full flex flex-col justify-between"
          aside={
            selectedInstructorIds.length > 0 ? (
              <span className="text-xs text-muted-foreground font-medium">
                {selectedInstructorIds.length} assigned
              </span>
            ) : undefined
          }
        >
          <div className="flex flex-col justify-between h-full space-y-4">
            <div className="space-y-3">
              <div className="flex flex-col gap-1.5">
                <label
                  className="text-sm font-medium"
                  htmlFor="instructor-search-input"
                >
                  Teaching Instructors{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (Optional)
                  </span>
                </label>

                {/* Selected instructor pills */}
                {selectedInstructorIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {selectedInstructorIds.map((id) => {
                      const inst = availableInstructors.find(
                        (i) => (i.id || i._id) === id,
                      );
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 text-primary border border-primary/20 px-2.5 py-1 text-xs font-medium"
                        >
                          {inst?.fullName || id}
                          <button
                            type="button"
                            onClick={() => handleRemoveInstructor(id)}
                            className="hover:text-destructive text-primary/70 font-bold"
                            title="Remove instructor"
                          >
                            ✕
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="relative" ref={instructorContainerRef}>
                  <input
                    ref={instructorInputRef}
                    id="instructor-search-input"
                    type="search"
                    className="w-full border border-border p-2.5 rounded-lg text-sm bg-background pr-8 focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Search instructor name to assign..."
                    autoComplete="off"
                    value={instructorSearch}
                    onChange={(e) => {
                      reset();
                      setInstructorSearch(e.target.value);
                      setIsInstructorDropdownOpen(true);
                    }}
                    onFocus={() => setIsInstructorDropdownOpen(true)}
                    onClick={() => setIsInstructorDropdownOpen(true)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setIsInstructorDropdownOpen(false);
                      }
                    }}
                  />
                  {instructorSearch && (
                    <button
                      type="button"
                      className="absolute right-2.5 top-3 text-muted-foreground hover:text-foreground text-xs"
                      onClick={() => {
                        setInstructorSearch("");
                        setIsInstructorDropdownOpen(true);
                      }}
                      title="Clear instructor search"
                    >
                      ✕
                    </button>
                  )}

                  {isInstructorDropdownOpen && (
                    <div className="absolute top-[calc(100%+4px)] left-0 right-0 z-50 max-h-56 overflow-y-auto bg-popover border border-border rounded-lg shadow-lg">
                      {filteredInstructors.length > 0 ? (
                        <ul className="divide-y divide-border/60">
                          {filteredInstructors.map((inst) => {
                            const instId = inst.id || inst._id || "";
                            return (
                              <li
                                key={instId}
                                className="p-2.5 text-xs cursor-pointer hover:bg-accent hover:text-accent-foreground flex justify-between items-center transition-colors"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleAddInstructor(instId);
                                }}
                              >
                                <div>
                                  <span className="font-semibold text-primary">
                                    {inst.fullName}
                                  </span>
                                  {inst.email && (
                                    <span className="ml-2 text-muted-foreground">
                                      {inst.email}
                                    </span>
                                  )}
                                </div>
                                <span className="text-primary font-medium">
                                  + Add
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <div className="p-3 text-xs text-muted-foreground">
                          {availableInstructors.length === 0
                            ? "Loading instructors..."
                            : selectedInstructorIds.length ===
                                availableInstructors.length
                              ? "All available instructors have been assigned."
                              : `No matching instructors found for "${instructorSearch}"`}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    </form>
  );
}
