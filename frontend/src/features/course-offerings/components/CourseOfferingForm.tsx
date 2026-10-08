import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/Alert";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { createCourseOffering, updateCourseOffering } from "../api";
import { fetchCourses } from "@/features/course-catalogue/api";
import { fetchTerms } from "@/features/academic-terms/api";
import { MAJORS, MAJOR_LABEL } from "@/lib/academic-enums";
import type { CourseOffering, CourseOfferingInput, EligibleGroup } from "../types";
import type { CatalogueCourse } from "@/features/course-catalogue/types";
import type { AcademicTerm } from "@/features/academic-terms/types";

interface CourseOfferingFormProps {
  offering?: CourseOffering;
  doneHref: string;
}

export function CourseOfferingForm({ offering, doneHref }: CourseOfferingFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const isEditing = !!offering;

  const [availableCourses, setAvailableCourses] = useState<CatalogueCourse[]>([]);
  const [availableTerms, setAvailableTerms] = useState<AcademicTerm[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Safely extract IDs handling both 'id' and mongoose '_id'
  const initialCourseId = offering?.course ? (offering.course.id || (offering.course as Record<string, string>)._id) : "";
  const initialTermId = offering?.term ? (offering.term.id || (offering.term as Record<string, string>)._id) : "";

  const [course, setCourse] = useState(initialCourseId);
  const [term, setTerm] = useState(initialTermId);
  
  // Instructors are a list of refs
  const [instructors, setInstructors] = useState<string>(
    offering?.instructors?.map((i) => i.id || (i as Record<string, string>)._id).join(", ") || ""
  );
  
  const [eligibleGroups, setEligibleGroups] = useState<EligibleGroup[]>(
    offering?.eligibleGroups || []
  );

  const { isSaving, error, submit } = useFormSubmit();

  useEffect(() => {
    if (!token) return;
    let isCancelled = false;
    
    Promise.all([
      fetchCourses(token, ""),
      fetchTerms(token)
    ]).then(([coursesPage, termsData]) => {
      if (isCancelled) return;
      setAvailableCourses(coursesPage.items || []);
      setAvailableTerms(termsData || []);
      setLoadingData(false);
    }).catch(() => {
      if (!isCancelled) setLoadingData(false);
    });
    
    return () => { isCancelled = true; };
  }, [token]);

  const handleAddGroup = () => {
    setEligibleGroups([...eligibleGroups, { major: "CS", semester: 1 }]);
  };

  const handleGroupChange = (index: number, field: keyof EligibleGroup, value: string | number) => {
    const newGroups = [...eligibleGroups];
    if (field === "semester") {
      const sem = typeof value === "number" ? value : parseInt(value, 10);
      newGroups[index] = {
        ...newGroups[index],
        semester: sem,
        major: sem < 5 ? "CS" : newGroups[index].major,
      };
    } else {
      newGroups[index] = { ...newGroups[index], [field]: value } as EligibleGroup;
    }
    setEligibleGroups(newGroups);
  };

  const handleRemoveGroup = (index: number) => {
    const newGroups = [...eligibleGroups];
    newGroups.splice(index, 1);
    setEligibleGroups(newGroups);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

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
    const uniqueGroups = expandedGroups.filter((g, index, self) =>
      index === self.findIndex((t) => t.major === g.major && t.semester === g.semester)
    );

    const input: CourseOfferingInput = {
      course,
      term,
      instructors: instructors.split(",").map((id) => id.trim()).filter(Boolean),
      eligibleGroups: uniqueGroups,
    };

    void submit(async () => {
      if (isEditing) {
        await updateCourseOffering(token, offering.id || (offering as Record<string, string>)._id, input);
      } else {
        await createCourseOffering(token, input);
      }
      navigate(doneHref);
    });
  };

  if (loadingData) return <p>Loading form...</p>;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 max-w-xl">
      <div className="flex flex-col gap-2">
        <label className="font-medium">Course</label>
        <select 
          className="border p-2 rounded"
          value={course} 
          onChange={(e) => setCourse(e.target.value)} 
          required 
        >
          <option value="" disabled>Select a course...</option>
          {availableCourses.map((c) => (
            <option key={c.id || (c as Record<string, string>)._id} value={c.id || (c as Record<string, string>)._id}>
              {c.code} - {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <label className="font-medium">Academic Term</label>
        <select 
          className="border p-2 rounded"
          value={term} 
          onChange={(e) => setTerm(e.target.value)} 
          required 
        >
          <option value="" disabled>Select a term...</option>
          {availableTerms.map((t) => (
            <option key={t.id || (t as Record<string, string>)._id} value={t.id || (t as Record<string, string>)._id}>
              {t.academicYear} {t.season}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-center">
          <label className="font-medium">Eligible Student Groups (Majors & Semesters)</label>
          <Button type="button" variant="outline" size="sm" onClick={handleAddGroup}>
            + Add Group
          </Button>
        </div>
        {eligibleGroups.length === 0 && (
          <p className="text-sm text-muted-foreground italic">No eligible groups added yet.</p>
        )}
        {eligibleGroups.map((g, i) => (
          <div key={i} className="flex gap-2 items-center bg-muted/30 p-2 rounded border">
            {g.semester < 5 ? (
              <div className="border p-2 rounded flex-1 bg-muted/50 text-sm text-muted-foreground flex items-center">
                General / Common (Semesters 1-4)
              </div>
            ) : (
              <select
                className="border p-2 rounded flex-1"
                value={g.major}
                onChange={(e) => handleGroupChange(i, "major", e.target.value)}
                required
              >
                {MAJORS.map((m) => (
                  <option key={m} value={m}>{MAJOR_LABEL[m]}</option>
                ))}
              </select>
            )}
            <select
              className="border p-2 rounded flex-1"
              value={g.semester}
              onChange={(e) => handleGroupChange(i, "semester", parseInt(e.target.value, 10))}
              required
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => (
                <option key={sem} value={sem}>Semester {sem}</option>
              ))}
            </select>
            <Button type="button" variant="destructive" size="sm" onClick={() => handleRemoveGroup(i)}>
              Remove
            </Button>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Note: For Semesters 1 to 4, all curriculum courses are common to both CS and DMET. Major specialization begins in Semester 5.
        </p>
      </div>

      <div className="flex flex-col gap-2 border-t pt-4">
        <label className="font-medium">Instructors (Database IDs)</label>
        <input 
          className="border p-2 rounded"
          placeholder="e.g. 64b0..., 64b1..."
          value={instructors} 
          onChange={(e) => setInstructors(e.target.value)} 
        />
        <p className="text-xs text-muted-foreground">
          Enter a comma-separated list of Instructor IDs. Since there is no directory API to search instructors yet, you must paste their IDs directly.
        </p>
      </div>

      <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
      <div className="flex gap-3">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : isEditing ? "Save Changes" : "Create Offering"}
        </Button>
        <Button variant="outline" render={<Link to={doneHref} />}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
