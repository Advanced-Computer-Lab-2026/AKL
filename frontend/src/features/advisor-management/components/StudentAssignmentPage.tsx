import { useState, useEffect, useCallback } from "react";
import { apiRequest, ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Select } from "@/components/ui/select";
import { SectionCard } from "@/components/SectionCard";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";

interface Student {
  id: string;
  fullName: string;
  email: string;
  studentProfile: {
    assignedAdvisor: {
      id: string;
      fullName: string;
      email: string;
    } | null;
  };
}

export function StudentAssignmentPage() {
  const { user, token } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [advisorEmail, setAdvisorEmail] = useState("");
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);

  const fetchStudents = useCallback(async () => {
    if (!token) return;
    try {
            const data = await apiRequest<Student[]>("/students", {
        token,
      });
      setStudents(data);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "An unexpected error occurred.";
      setStatus({ type: "error", message });
    }
  }, [token]);

  useEffect(() => {
    async function load() {
      if (!token) return;
      await fetchStudents();
    }
    load();
  }, [fetchStudents, token]);

  if (!user) return null;

  async function handleAssignAdvisor() {
    if (!selectedStudentId) return;

    setStatus(null);
    try {
      await apiRequest(`/students/${selectedStudentId}/advisor`, {
        method: "PATCH",
        body: { advisorEmail },
        token,
      });
      setStatus({ type: "success", message: "Advisor assigned successfully." });
      setAdvisorEmail("");
      setIsAssignDialogOpen(false);
      await fetchStudents(); // Refresh list
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "An unexpected error occurred.";
      setStatus({ type: "error", message });
    }
  }

  const selectedStudent = students.find(s => s.id === selectedStudentId);

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Student Advisor Assignment">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold">Select Student</label>
            <Select
              className="h-11 rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
              value={selectedStudentId || ""}
              onChange={(e) => setSelectedStudentId(e.target.value || null)}
            >
              <option value="">Select a student...</option>
              {students.map(s => (
                <option key={s.id} value={s.id}>{s.fullName} ({s.email})</option>
              ))}
            </Select>
          </div>

          {selectedStudent && (
            <div className="rounded-lg bg-muted p-4 text-sm">
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Current Advisor:</span>
                <span className="font-semibold">
                  {selectedStudent.studentProfile.assignedAdvisor
                    ? `${selectedStudent.studentProfile.assignedAdvisor.fullName} (${selectedStudent.studentProfile.assignedAdvisor.email})`
                    : "No advisor assigned"}
                </span>
              </div>
              <Button
                variant="outline"
                className="mt-4 w-full sm:w-auto"
                onClick={() => setIsAssignDialogOpen(true)}
              >
                Assign / Reassign Advisor
              </Button>
            </div>
          )}
        </div>

        <Dialog
          open={isAssignDialogOpen}
          onOpenChange={setIsAssignDialogOpen}
          title="Assign Advisor"
          subtitle={selectedStudent ? `Assigning advisor for ${selectedStudent.fullName}` : "Assign Advisor"}
        >
          <div className="flex flex-col gap-4">
            <TextField
              id="assign-advisor-email"
              label="Advisor GUC Email"
              placeholder="name@guc.edu.eg"
              value={advisorEmail}
              onChange={(e) => setAdvisorEmail(e.target.value)}
              required
            />
            <div className="flex justify-end gap-3 mt-4">
              <Button variant="ghost" onClick={() => setIsAssignDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleAssignAdvisor} disabled={!advisorEmail}>Assign Advisor</Button>
            </div>
          </div>
        </Dialog>
      </SectionCard>

      {status && (
        <Alert variant={status.type}>
          {status.message}
        </Alert>
      )}
    </div>
  );
}
