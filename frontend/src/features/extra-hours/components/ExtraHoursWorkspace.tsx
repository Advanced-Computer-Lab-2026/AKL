import { SearchX } from "lucide-react";
import { useState } from "react";
import { BackLink } from "@/components/BackLink";
import { Highlight } from "@/components/Highlight";
import { ListEmptyState } from "@/components/ListEmptyState";
import { MultiSelectField } from "@/components/MultiSelectField";
import { Button } from "@/components/ui/button";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import { ROLE_HOME } from "@/lib/auth-types";
import { useExtraHours } from "../hooks/useExtraHours";
import {
  DECISION_LABEL,
  SETTLEMENT_OPTION_LABEL,
  SETTLEMENT_STATUS_LABEL,
} from "../labels";
import { RequestDetails } from "./RequestDetails";
import { StudentActions } from "./StudentActions";
import { money } from "../types";
import { formatDate } from "@/lib/dateTime";

const DECISION_OPTIONS = [
  { value: "PENDING", label: DECISION_LABEL.PENDING },
  { value: "APPROVED", label: DECISION_LABEL.APPROVED },
  { value: "REJECTED", label: DECISION_LABEL.REJECTED },
  { value: "WITHDRAWN", label: DECISION_LABEL.WITHDRAWN },
  { value: "CANCELLED", label: DECISION_LABEL.CANCELLED },
];

const OPTION_OPTIONS = [
  { value: "NONE", label: SETTLEMENT_OPTION_LABEL.NONE },
  { value: "WALLET", label: SETTLEMENT_OPTION_LABEL.WALLET },
  { value: "GATEWAY", label: SETTLEMENT_OPTION_LABEL.GATEWAY },
  { value: "INSTALLMENT", label: SETTLEMENT_OPTION_LABEL.INSTALLMENT },
];

const STATUS_OPTIONS = [
  { value: "NOT_APPLICABLE", label: SETTLEMENT_STATUS_LABEL.NOT_APPLICABLE },
  {
    value: "AWAITING_PAYMENT_CHOICE",
    label: SETTLEMENT_STATUS_LABEL.AWAITING_PAYMENT_CHOICE,
  },
  { value: "PROCESSING", label: SETTLEMENT_STATUS_LABEL.PROCESSING },
  { value: "PAID", label: SETTLEMENT_STATUS_LABEL.PAID },
  { value: "DEFERRED", label: SETTLEMENT_STATUS_LABEL.DEFERRED },
  { value: "FAILED", label: SETTLEMENT_STATUS_LABEL.FAILED },
  { value: "CANCELLED", label: SETTLEMENT_STATUS_LABEL.CANCELLED },
  { value: "REFUNDED", label: SETTLEMENT_STATUS_LABEL.REFUNDED },
];

export function ExtraHoursWorkspace() {
  const state = useExtraHours();
  const goBack = useBackNavigation(
    state.user ? ROLE_HOME[state.user.role] : "/",
  );
  const [studentId, setStudentId] = useState("");
  const [advisor, setAdvisor] = useState("");
  const [decision, setDecision] = useState<string[]>([]);
  const [method, setMethod] = useState<string[]>([]);
  const [status, setStatus] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const filter = (nextPage: number) => {
    const q = new URLSearchParams({ page: String(nextPage) });
    for (const [key, value] of Object.entries({
      studentId,
      requestedBy: advisor,
      decision: decision.join(","),
      settlementOption: method.join(","),
      settlementStatus: status.join(","),
    }))
      if (value) q.set(key, value);
    state.setQuery(q.toString());
    setPage(nextPage);
  };
  return (
    <div className="space-y-6 p-6">
      <BackLink onClick={goBack}>Back</BackLink>
      <h1 className="text-3xl font-semibold">Extra credit hours</h1>
      <p>
        Review requests, settle approved charges, and track decisions and
        payment history.
      </p>
      {state.error && (
        <p role="alert" className="rounded border p-3 text-destructive">
          {state.error}
        </p>
      )}
      {state.busy && <p role="status">Working…</p>}
      {state.user?.role !== "STUDENT" && (
        <StudentActions
          token={state.token}
          role={state.user?.role}
          busy={state.busy}
          run={state.run}
        />
      )}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          filter(1);
        }}
      >
        <label>
          Student ID
          <input
            className="block rounded border p-2"
            placeholder="64-12345"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          />
        </label>
        <label>
          Requesting advisor ID
          <input
            className="block rounded border p-2"
            value={advisor}
            onChange={(e) => setAdvisor(e.target.value)}
          />
        </label>
        <div className="min-w-48">
          <MultiSelectField
            id="workspace-decision"
            label="Decision"
            placeholder="All decisions"
            value={decision}
            options={DECISION_OPTIONS}
            onChange={setDecision}
          />
        </div>
        <div className="min-w-48">
          <MultiSelectField
            id="workspace-method"
            label="Settlement option"
            placeholder="All options"
            value={method}
            options={OPTION_OPTIONS}
            onChange={setMethod}
          />
        </div>
        <div className="min-w-52">
          <MultiSelectField
            id="workspace-status"
            label="Settlement status"
            placeholder="All statuses"
            value={status}
            options={STATUS_OPTIONS}
            onChange={setStatus}
          />
        </div>
        <Button type="submit" disabled={state.busy}>
          Search / filter
        </Button>
      </form>
      <p>{state.total} requests</p>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr>
              <th>Student</th>
              <th>Advisor</th>
              <th>Submitted</th>
              <th>Decision</th>
              <th>Settlement</th>
              <th>Total</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {state.rows.map((r) => (
              <tr key={r._id}>
                <td>
                  {typeof r.student === "string" ? (
                    <Highlight text={r.student} search={studentId} />
                  ) : (
                    <>
                      <Highlight text={r.student.fullName} search={studentId} />
                      {r.student.studentProfile?.studentId ? (
                        <>
                          {" ("}
                          <Highlight
                            text={r.student.studentProfile.studentId}
                            search={studentId}
                          />
                          {")"}
                        </>
                      ) : null}
                    </>
                  )}
                </td>
                <td>
                  <Highlight
                    text={
                      typeof r.requestedBy === "string"
                        ? r.requestedBy
                        : r.requestedBy.fullName
                    }
                    search={advisor}
                  />
                </td>
                <td>{formatDate(r.createdAt)}</td>
                <td>{r.decision}</td>
                <td>
                  {r.settlementOption} · {r.settlementStatus}
                </td>
                <td>{money(r.amountCents)}</td>
                <td>
                  <Button
                    variant="outline"
                    disabled={state.busy}
                    onClick={() => state.select(r._id)}
                  >
                    Open
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!state.rows.length && (
        <ListEmptyState
          icon={SearchX}
          message="No requests match these filters."
          className="m-0"
        />
      )}
      <div className="flex gap-3">
        <Button
          disabled={page === 1 || state.busy}
          onClick={() => filter(page - 1)}
        >
          Previous
        </Button>
        <span>Page {page}</span>
        <Button
          disabled={page * 20 >= state.total || state.busy}
          onClick={() => filter(page + 1)}
        >
          Next
        </Button>
      </div>
      {state.detail && (
        <>
          <Button variant="outline" onClick={() => state.setDetail(null)}>
            Close details
          </Button>
          <RequestDetails
            detail={state.detail}
            role={state.user?.role}
            token={state.token}
            busy={state.busy}
            run={state.run}
            action={state.action}
            onUpdate={state.setDetail}
          />
        </>
      )}
    </div>
  );
}
