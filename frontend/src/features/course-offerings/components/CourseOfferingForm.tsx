import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/SectionCard";
import { FloatingAlert } from "@/components/FloatingAlert";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import {
  createCourseOffering,
  updateCourseOffering,
  fetchInstructors,
  createSlotGroup,
  type InstructorOption,
} from "../api";
import { fetchCourses } from "@/features/course-catalogue/api";
import { fetchTerms } from "@/features/academic-terms/api";
import { MAJORS, MAJOR_LABEL } from "@/lib/academic-enums";
import { ADMIN_OFFERINGS_ROUTE } from "@/lib/navigation";
import type {
  CourseOffering,
  CourseOfferingInput,
  EligibleGroup,
  SlotGroupInput,
} from "../types";
import type { CatalogueCourse } from "@/features/course-catalogue/types";
import type { AcademicTerm } from "@/features/academic-terms/types";

interface CourseOfferingFormProps {
  offering?: CourseOffering;
  doneHref: string;
  draftSlots?: SlotGroupInput[];
}

export function CourseOfferingForm({
  offering,
  doneHref,
  draftSlots = [],
}: CourseOfferingFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const isEditing = !!offering;

  const [availableCourses, setAvailableCourses] = useState<CatalogueCourse[]>([]);
  const [availableTerms, setAvailableTerms] = useState<AcademicTerm[]>([]);
  const [availableInstructors, setAvailableInstructors] = useState<InstructorOption[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Safely extract IDs handling both 'id' and mongoose '_id'
  const initialCourseId = offering?.course
    ? offering.course.id || (offering.course as unknown as Record<string, string>)._id
    : "";
  const initialTermId = offering?.term
    ? offering.term.id || (offering.term as unknown as Record<string, string>)._id
    : "";

  const [course, setCourse] = useState(initialCourseId);
  const [courseSearch, setCourseSearch] = useState(
    offering?.course ? `${offering.course.code} - ${offering.course.name}` : ""
  );
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  const [term, setTerm] = useState(initialTermId);

  // Instructor search state (identical to course search)
  const [instructorSearch, setInstructorSearch] = useState("");
  const [isInstructorDropdownOpen, setIsInstructorDropdownOpen] = useState(false);
  const instructorDropdownRef = React.useRef<HTMLDivElement>(null);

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
    }
  );

  const [eligibleGroups, setEligibleGroups] =
    useState<EligibleGroup[]>(initialEligibleGroups);

  const { isSaving, error, submit, reset } = useFormSubmit();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsDropdownOpen(false);
      }
      if (
        instructorDropdownRef.current &&
        !instructorDropdownRef.current.contains(target)
      ) {
        setIsInstructorDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!token) return;
    let isCancelled = false;

    Promise.all([
      fetchCourses(token, "limit=100&availability=AVAILABLE"),
      fetchTerms(token),
      fetchInstructors(token).catch(() => [] as InstructorOption[]),
    ])
      .then(([coursesPage, termsData, instructorsData]) => {
        if (isCancelled) return;
        const sorted = (coursesPage.items || []).slice().sort((a, b) =>
          a.code.localeCompare(b.code, undefined, { numeric: true })
        );
        setAvailableCourses(sorted);
        setAvailableTerms(termsData || []);
        setAvailableInstructors(instructorsData || []);
        setLoadingData(false);
      })
      .catch(() => {
        if (!isCancelled) setLoadingData(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [token]);

  const filteredCourses = React.useMemo(() => {
    if (!courseSearch.trim()) return availableCourses;
    const q = courseSearch.toLowerCase().trim();
    return availableCourses.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q)
    );
  }, [availableCourses, courseSearch]);

  const filteredInstructors = React.useMemo(() => {
    const unselected = availableInstructors.filter(
      (inst) => !selectedInstructorIds.includes(inst.id || inst._id || "")
    );
    if (!instructorSearch.trim()) return unselected;
    const q = instructorSearch.toLowerCase().trim();
    return unselected.filter(
      (inst) =>
        inst.fullName.toLowerCase().includes(q) ||
        (inst.email && inst.email.toLowerCase().includes(q))
    );
  }, [availableInstructors, selectedInstructorIds, instructorSearch]);

  const selectedCourse = React.useMemo(() => {
    return availableCourses.find(
      (c) => (c.id || (c as unknown as Record<string, string>)._id) === course
    );
  }, [availableCourses, course]);

  const selectedTerm = React.useMemo(() => {
    return availableTerms.find(
      (t) => (t.id || (t as unknown as Record<string, string>)._id) === term
    );
  }, [availableTerms, term]);

  const handleAddGroup = () => {
    reset();
    setEligibleGroups([...eligibleGroups, { major: "CS", semester: 1 }]);
  };

  const handleGroupChange = (
    index: number,
    field: keyof EligibleGroup,
    value: string | number
  ) => {
    reset();
    const newGroups = [...eligibleGroups];
    if (field === "semester") {
      const sem = typeof value === "number" ? value : parseInt(value, 10);
      newGroups[index] = {
        ...newGroups[index],
        semester: sem,
        major: sem < 5 ? "CS" : newGroups[index].major,
      };
    } else {
      newGroups[index] = {
        ...newGroups[index],
        [field]: value,
      } as EligibleGroup;
    }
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
      alert("Please select a valid course from the suggestions list.");
      return;
    }

    if (!term) {
      alert("Please select an academic term.");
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
        self.findIndex((t) => t.major === g.major && t.semester === g.semester)
    );

    const input: CourseOfferingInput = {
      course,
      term,
      instructors: selectedInstructorIds,
      eligibleGroups: uniqueGroups,
    };

    void submit(async () => {
      if (isEditing) {
        await updateCourseOffering(
          token,
          offering.id || (offering as unknown as Record<string, string>)._id,
          input
        );
        navigate(doneHref);
      } else {
        const created = await createCourseOffering(token, input);
        const newId = created.id || (created as unknown as Record<string, string>)._id;
        // Save any draft slots configured before saving offering
        if (draftSlots && draftSlots.length > 0) {
          for (const s of draftSlots) {
            await createSlotGroup(token, newId, s);
          }
        }
        navigate(`${ADMIN_OFFERINGS_ROUTE}/${newId}`);
      }
    });
  };

  if (loadingData) return <p>Loading form...</p>;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 w-full">
      <FloatingAlert message={error} onDismiss={reset} autoDismissMs={6000} />

      {/* Row 1: Course (left) & Academic Term (right) - Perfectly aligned and stretched */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        <SectionCard
          title="Course Information"
          className="h-full flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="relative flex flex-col gap-1.5" ref={dropdownRef}>
              <label
                className="text-sm font-medium"
                htmlFor="course-search-input"
              >
                Course Selection <span className="text-destructive">*</span>
              </label>
              <div className="relative">
                <input
                  id="course-search-input"
                  type="search"
                  className="w-full border p-2.5 rounded text-sm bg-background pr-8 focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Search by code or title (e.g. CSEN 102, Maths)..."
                  autoComplete="off"
                  value={courseSearch}
                  onChange={(e) => {
                    reset();
                    setCourseSearch(e.target.value);
                    setIsDropdownOpen(true);
                    if (!e.target.value.trim()) {
                      setCourse("");
                    }
                  }}
                  onFocus={() => setIsDropdownOpen(true)}
                  required={!course}
                />
                {course && (
                  <button
                    type="button"
                    className="absolute right-2.5 top-3 text-muted-foreground hover:text-foreground text-xs"
                    onClick={() => {
                      reset();
                      setCourse("");
                      setCourseSearch("");
                      setIsDropdownOpen(true);
                    }}
                    title="Clear course selection"
                  >
                    ✕
                  </button>
                )}
              </div>

              {isDropdownOpen && (
                <div className="absolute top-[calc(100%+4px)] left-0 right-0 z-50 max-h-60 overflow-y-auto bg-popover border border-border rounded-md shadow-lg">
                  {filteredCourses.length > 0 ? (
                    <ul className="divide-y divide-border">
                      {filteredCourses.map((c) => {
                        const cId = c.id || (c as unknown as Record<string, string>)._id;
                        const isSelected = cId === course;
                        return (
                          <li
                            key={cId}
                            className={`p-2.5 text-sm cursor-pointer hover:bg-accent hover:text-accent-foreground flex justify-between items-center transition-colors ${
                              isSelected ? "bg-accent/60 font-medium" : ""
                            }`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              reset();
                              setCourse(cId);
                              setCourseSearch(`${c.code} - ${c.name}`);
                              setIsDropdownOpen(false);
                            }}
                          >
                            <div>
                              <span className="font-semibold text-primary">
                                {c.code}
                              </span>
                              <span className="ml-2 text-foreground">
                                {c.name}
                              </span>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              Sem {c.recommendedSemester}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="p-3 text-sm text-muted-foreground">
                      No courses found matching &ldquo;{courseSearch}&rdquo;
                    </div>
                  )}
                </div>
              )}
            </div>

            {selectedCourse ? (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5 text-sm min-h-[76px] flex flex-col justify-center">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-primary">
                    {selectedCourse.code}
                  </span>
                  <span className="text-xs rounded bg-primary/10 text-primary px-2 py-0.5 font-medium">
                    {selectedCourse.totalCreditHours} Credit Hrs
                  </span>
                </div>
                <div className="text-foreground font-medium truncate">
                  {selectedCourse.name}
                </div>
                <div className="text-xs text-muted-foreground flex gap-4 pt-1 border-t">
                  <span>
                    Recommended: Semester {selectedCourse.recommendedSemester}
                  </span>
                  <span>Type: {selectedCourse.courseType}</span>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed bg-muted/10 p-3 text-xs text-muted-foreground min-h-[76px] flex items-center justify-center text-center">
                Type in the search bar above to filter and pick a course from the dropdown.
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Academic Term"
          className="h-full flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label
                className="text-sm font-medium"
                htmlFor="offering-term-select"
              >
                Term Selection <span className="text-destructive">*</span>
              </label>
              <select
                id="offering-term-select"
                className="w-full border p-2.5 rounded text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                value={term}
                onChange={(e) => {
                  reset();
                  setTerm(e.target.value);
                }}
                required
              >
                <option value="" disabled>
                  Select a term...
                </option>
                {availableTerms.map((t) => (
                  <option
                    key={t.id || (t as unknown as Record<string, string>)._id}
                    value={t.id || (t as unknown as Record<string, string>)._id}
                  >
                    {t.academicYear} {t.season}
                  </option>
                ))}
              </select>
            </div>

            {selectedTerm ? (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5 text-sm min-h-[76px] flex flex-col justify-center">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    {selectedTerm.academicYear} — {selectedTerm.season}
                  </span>
                  <span className="text-xs rounded bg-primary/10 text-primary px-2 py-0.5 font-medium">
                    {selectedTerm.status}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground pt-1 border-t flex gap-4">
                  <span>
                    Start: {selectedTerm.teachingStart || selectedTerm.termStart}
                  </span>
                  <span>
                    End: {selectedTerm.teachingEnd || selectedTerm.termEnd}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed bg-muted/10 p-3 text-xs text-muted-foreground min-h-[76px] flex items-center justify-center text-center">
                Select the academic year and semester season for this course offering.
              </div>
            )}
          </div>
        </SectionCard>
      </div>

      {/* Row 2: Eligible Cohorts (left) & Assigned Instructors (right) - Perfectly aligned and stretched */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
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
                Define student semesters and majors permitted to enroll in this offering.
              </p>

              {eligibleGroups.length === 0 ? (
                <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  No eligible cohorts added yet. Click &ldquo;+ Add Cohort&rdquo; to add one.
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {eligibleGroups.map((g, i) => (
                    <div
                      key={i}
                      className="flex gap-2 items-center bg-muted/30 p-2 rounded-lg border"
                    >
                      {g.semester < 5 ? (
                        <div className="border p-2 rounded flex-1 bg-muted/50 text-xs text-muted-foreground flex items-center font-medium">
                          General / Common (Sem 1-4)
                        </div>
                      ) : (
                        <select
                          className="border p-2 rounded text-sm flex-1 bg-background"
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
                        </select>
                      )}
                      <select
                        className="border p-2 rounded text-sm w-36 bg-background"
                        value={g.semester}
                        onChange={(e) =>
                          handleGroupChange(
                            i,
                            "semester",
                            parseInt(e.target.value, 10)
                          )
                        }
                        required
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => (
                          <option key={sem} value={sem}>
                            Semester {sem}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 px-2"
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

            <div className="rounded border bg-muted/20 p-2.5 text-xs text-muted-foreground mt-auto">
              <strong>Notice:</strong> For Semesters 1 to 4, courses are common to both CS and DMET. Major specialization begins in Semester 5.
            </div>
          </div>
        </SectionCard>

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
              {/* Instructor Search Bar - Identical to Course Search */}
              <div
                className="relative flex flex-col gap-1.5"
                ref={instructorDropdownRef}
              >
                <label
                  className="text-sm font-medium"
                  htmlFor="instructor-search-input"
                >
                  Teaching Instructors{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (Optional)
                  </span>
                </label>
                <div className="relative">
                  <input
                    id="instructor-search-input"
                    type="search"
                    className="w-full border p-2.5 rounded text-sm bg-background pr-8 focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Search by instructor name or email (e.g. Slim, Ismail)..."
                    autoComplete="off"
                    value={instructorSearch}
                    onChange={(e) => {
                      reset();
                      setInstructorSearch(e.target.value);
                      setIsInstructorDropdownOpen(true);
                    }}
                    onFocus={() => setIsInstructorDropdownOpen(true)}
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
                </div>

                {isInstructorDropdownOpen && (
                  <div className="absolute top-[calc(100%+4px)] left-0 right-0 z-50 max-h-60 overflow-y-auto bg-popover border border-border rounded-md shadow-lg">
                    {filteredInstructors.length > 0 ? (
                      <ul className="divide-y divide-border">
                        {filteredInstructors.map((inst) => {
                          const instId = inst.id || inst._id || "";
                          return (
                            <li
                              key={instId}
                              className="p-2.5 text-sm cursor-pointer hover:bg-accent hover:text-accent-foreground flex justify-between items-center transition-colors"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                reset();
                                setSelectedInstructorIds([
                                  ...selectedInstructorIds,
                                  instId,
                                ]);
                                setInstructorSearch("");
                                setIsInstructorDropdownOpen(false);
                              }}
                            >
                              <div>
                                <span className="font-semibold text-primary">
                                  {inst.fullName}
                                </span>
                                {inst.email && (
                                  <span className="ml-2 text-xs text-muted-foreground">
                                    {inst.email}
                                  </span>
                                )}
                              </div>
                              <span className="text-xs text-primary font-medium">
                                + Add
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="p-3 text-sm text-muted-foreground">
                        {availableInstructors.length === 0
                          ? "Loading instructors..."
                          : `No matching instructors found for "${instructorSearch}"`}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Selected Instructors chip tags */}
              {selectedInstructorIds.length > 0 ? (
                <div className="rounded-lg border bg-muted/30 p-2.5 max-h-40 overflow-y-auto space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
                    <span>Assigned Faculty:</span>
                    <button
                      type="button"
                      className="text-xs text-destructive hover:underline"
                      onClick={() => {
                        reset();
                        setSelectedInstructorIds([]);
                      }}
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedInstructorIds.map((instId) => {
                      const inst = availableInstructors.find(
                        (i) => (i.id || i._id) === instId
                      );
                      const label = inst ? inst.fullName : instId;
                      return (
                        <span
                          key={instId}
                          className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium border border-primary/20"
                        >
                          {label}
                          <button
                            type="button"
                            className="hover:text-destructive text-muted-foreground ml-0.5 text-xs font-bold"
                            onClick={() => {
                              reset();
                              setSelectedInstructorIds(
                                selectedInstructorIds.filter(
                                  (id) => id !== instId
                                )
                              );
                            }}
                            title="Remove instructor"
                          >
                            ✕
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  No instructors selected. Type in the search bar above to assign faculty.
                </div>
              )}
            </div>

            <div className="rounded border bg-muted/20 p-2.5 text-xs text-muted-foreground mt-auto">
              <strong>Roles:</strong> Admin defines available slots and eligible cohorts. Coordinator assigns student groups to slots during timetable generation.
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving
            ? "Saving..."
            : isEditing
              ? "Save Changes"
              : "Create Offering"}
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to={doneHref} />}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
