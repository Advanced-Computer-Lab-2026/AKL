import { useState } from "react";
import { apiRequest, ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { SectionCard } from "@/components/SectionCard";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";

interface Advisor {
  fullName: string;
  email: string;
}

export function AdvisorManagementPage() {
  const { user, token } = useAuth();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [addedAdvisor, setAddedAdvisor] = useState<Advisor | null>(null);

  const [removeEmail, setRemoveEmail] = useState("");
  const [isRemoveDialogOpen, setIsRemoveDialogOpen] = useState(false);

  if (!user) return null;

  async function handleAddAdvisor(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setAddedAdvisor(null);

    try {
      const data = await apiRequest<{ fullName: string }>("/advisors", {
        method: "POST",
        body: { email },
        token,
      });

      setAddedAdvisor({ fullName: data.fullName, email });
      setStatus({ type: "success", message: `Advisor ${data.fullName} has been added to the system.` });
      setEmail("");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "An unexpected error occurred.";
      setStatus({ type: "error", message });
    }
  }

  async function handleRemoveAdvisor() {
    try {
      await apiRequest(`/advisors/${removeEmail}`, {
        method: "DELETE",
        token,
      });
      setStatus({ type: "success", message: "Advisor has been removed from the system." });
      setRemoveEmail("");
      setIsRemoveDialogOpen(false);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "An unexpected error occurred.";
      setStatus({ type: "error", message });
      setIsRemoveDialogOpen(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Add Advisor">
        <form onSubmit={handleAddAdvisor} className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <TextField
            id="add-advisor-email"
            label="Advisor GUC Email"
            placeholder="name@guc.edu.eg"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Button type="submit" className="sm:w-auto">Add Advisor</Button>
        </form>

        {addedAdvisor && (
          <div className="mt-4 rounded-lg bg-muted p-3 text-sm">
            <span className="font-semibold">Added: </span>
            {addedAdvisor.fullName} ({addedAdvisor.email})
          </div>
        )}
      </SectionCard>

      <SectionCard title="Remove Advisor">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <TextField
            id="remove-advisor-email"
            label="Advisor GUC Email"
            placeholder="name@guc.edu.eg"
            value={removeEmail}
            onChange={(e) => setRemoveEmail(e.target.value)}
            required
          />
          <Button
            variant="destructive"
            onClick={() => setIsRemoveDialogOpen(true)}
            disabled={!removeEmail}
          >
            Remove Advisor
          </Button>
        </div>

        <Dialog
          open={isRemoveDialogOpen}
          onOpenChange={setIsRemoveDialogOpen}
          title="Remove Advisor"
          subtitle="Are you sure you want to remove this advisor from the system?"
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              Removing an advisor will prevent them from performing further actions in the advising system.
              Previous actions and history will be preserved for audit purposes.
            </p>
            <div className="flex justify-end gap-3 mt-4">
              <Button variant="ghost" onClick={() => setIsRemoveDialogOpen(false)}>Cancel</Button>
              <Button variant="destructive" onClick={handleRemoveAdvisor}>Confirm Removal</Button>
            </div>
          </div>
        </Dialog>
      </SectionCard>

      {status && (
        <Alert variant={status.type === "error" ? "error" : "info"}>
          {status.message}
        </Alert>
      )}
    </div>
  );
}
