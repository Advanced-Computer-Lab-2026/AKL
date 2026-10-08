import React, { useState, useEffect } from "react";
import { Link } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { fetchTerms } from "@/features/academic-terms/api";
import type { AcademicTerm } from "@/features/academic-terms/types";
import { fetchCourseOfferings, CourseOfferingList } from "@/features/course-offerings";
import { ADMIN_OFFERINGS_ROUTE } from "@/lib/navigation";
import type { CourseOffering } from "@/features/course-offerings/types";

export function CourseOfferingsPage() {
  const { token } = useAuth();
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [selectedTermId, setSelectedTermId] = useState<string>("");
  const [offerings, setOfferings] = useState<CourseOffering[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let isCancelled = false;
    fetchTerms(token).then((data) => {
      if (isCancelled) return;
      setTerms(data);
      if (data.length > 0) {
        setSelectedTermId(data[0].id);
      } else {
        setLoading(false);
      }
    });
    return () => { isCancelled = true; };
  }, [token]);

  useEffect(() => {
    if (!token || !selectedTermId) return;
    let isCancelled = false;
    fetchCourseOfferings(token, selectedTermId).then((data) => {
      if (isCancelled) return;
      setOfferings(data);
      setLoading(false);
    });
    return () => { isCancelled = true; };
  }, [token, selectedTermId]);

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Course Offerings"
        action={<Button nativeButton={false} render={<Link to={`${ADMIN_OFFERINGS_ROUTE}/new`} />}>New Offering</Button>}
      />

      <div className="flex items-center gap-4">
        <label className="font-medium">Term</label>
        <select 
          className="border p-2 rounded"
          value={selectedTermId}
          onChange={(e) => {
            setSelectedTermId(e.target.value);
            setLoading(true);
          }}
        >
          {terms.map((t) => (
            <option key={t.id} value={t.id}>
              {t.academicYear} {t.season}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : (
        <CourseOfferingList 
          offerings={offerings} 
          getEditHref={(id) => `${ADMIN_OFFERINGS_ROUTE}/${id}`} 
        />
      )}
    </div>
  );
}
