import { SearchX } from "lucide-react";
import { useState } from "react";
import { BackLink } from "@/components/BackLink";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Button } from "@/components/ui/button";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import { ROLE_HOME } from "@/lib/auth-types";
import { useExtraHours } from "../hooks/useExtraHours";
import { RequestDetails } from "./RequestDetails";
import { StudentActions } from "./StudentActions";
import { money } from "../types";
import { formatDate } from "@/lib/dateTime";
export function ExtraHoursWorkspace() {
  const state = useExtraHours();
  const goBack = useBackNavigation(
    state.user ? ROLE_HOME[state.user.role] : "/",
  );
  const [studentId, setStudentId] = useState("");
  const [advisor, setAdvisor] = useState("");
  const [decision, setDecision] = useState("");
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const filter = (nextPage: number) => {
    const q = new URLSearchParams({ page: String(nextPage) });
    for (const [key, value] of Object.entries({
      studentId,
      requestedBy: advisor,
      decision,
      settlementOption: method,
      settlementStatus: status,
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
        <label>
          Decision
          <select
            className="block rounded border p-2"
            value={decision}
            onChange={(e) => setDecision(e.target.value)}
          >
            <option value="">All</option>
            {["PENDING", "APPROVED", "REJECTED", "WITHDRAWN", "CANCELLED"].map(
              (v) => (
                <option key={v}>{v}</option>
              ),
            )}
          </select>
        </label>
        <label>
          Settlement option
          <select
            className="block rounded border p-2"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            <option value="">All</option>
            {["NONE", "WALLET", "GATEWAY", "INSTALLMENT"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Settlement status
          <select
            className="block rounded border p-2"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All</option>
            {[
              "NOT_APPLICABLE",
              "AWAITING_PAYMENT_CHOICE",
              "PROCESSING",
              "PAID",
              "DEFERRED",
              "FAILED",
              "CANCELLED",
              "REFUNDED",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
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
                  {typeof r.student === "string"
                    ? r.student
                    : `${r.student.fullName} (${r.student.studentProfile?.studentId})`}
                </td>
                <td>
                  {typeof r.requestedBy === "string"
                    ? r.requestedBy
                    : r.requestedBy.fullName}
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
