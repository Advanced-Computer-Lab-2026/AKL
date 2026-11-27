import { useState } from "react";
import { RefreshButton } from "@/components/RefreshButton";
import { Button } from "@/components/ui/button";
import { act, downloadReceipt, getDetail } from "../api";
import { money, type Detail } from "../types";
import { formatDateTime } from "@/lib/dateTime";
interface Props {
  detail: Detail;
  role?: string;
  token: string | null;
  busy: boolean;
  run: (work: () => Promise<unknown>) => Promise<void>;
  action: (path: string, body?: unknown) => Promise<void>;
  onUpdate: (detail: Detail) => void;
}
export function RequestDetails({
  detail,
  role,
  token,
  busy,
  run,
  action,
  onUpdate,
}: Props) {
  const [note, setNote] = useState("");
  const r = detail.request;
  const id = r._id;
  return (
    <section className="space-y-4 rounded-xl border p-5">
      <h2 className="text-xl font-semibold">Request details</h2>
      <p>
        {r.decision} · {r.settlementStatus} · {r.settlementOption}
      </p>
      <p>
        Standard allowance: {r.standardAllowance} hours. Requested:{" "}
        {r.requestedHours}. Resulting total: {r.totalHours}. Graduation
        exception: {r.graduatingWithinYear ? "Verified" : "No"}.
      </p>
      <table className="w-full text-left">
        <thead>
          <tr>
            <th>Course</th>
            <th>Hours</th>
            <th>Rate</th>
            <th>Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {r.items.map((i) => (
            <tr key={i.course}>
              <td>
                {i.code} — {i.name} ({i.repeated ? "Repeated" : "New"})
              </td>
              <td>{i.hours}</td>
              <td>{money(i.rateCents)}</td>
              <td>{money(i.amountCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="font-semibold">Total: {money(r.amountCents)}</p>
      {r.responseNote && <p>Coordinator response: {r.responseNote}</p>}
      {role === "COORDINATOR" && (
        <>
          <label className="block">
            Response / cancellation reason
            <textarea
              className="block w-full rounded border p-2"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="flex gap-2">
            {r.decision === "PENDING" &&
              ["APPROVED", "REJECTED"].map((decision) => (
                <Button
                  key={decision}
                  variant={decision === "APPROVED" ? "approve" : "destructive"}
                  disabled={busy || !note.trim()}
                  onClick={() => action(`/${id}/decision`, { decision, note })}
                >
                  {decision === "APPROVED" ? "Approve" : "Reject"}
                </Button>
              ))}
            {r.decision === "APPROVED" && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Any paid or deferred charge must be reversed in Finance after
                  cancellation.
                </p>
                <Button
                  variant="destructive"
                  disabled={busy || !note.trim()}
                  onClick={() => action(`/${id}/cancel`, { note })}
                >
                  Cancel request
                </Button>
              </div>
            )}
          </div>
        </>
      )}
      {role === "ADVISOR" && r.decision === "PENDING" && (
        <Button disabled={busy} onClick={() => action(`/${id}/withdraw`)}>
          Withdraw request
        </Button>
      )}
      {role === "STUDENT" &&
        r.decision === "APPROVED" &&
        !detail.settlement && (
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy || r.settlementStatus === "PROCESSING"}
              onClick={() => action(`/${id}/settle`, { method: "WALLET" })}
            >
              Pay {money(r.amountCents)} from wallet
            </Button>
            <Button
              disabled={busy || r.settlementStatus === "PROCESSING"}
              onClick={() => action(`/${id}/settle`, { method: "INSTALLMENT" })}
            >
              Confirm next installment charge
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const attempt = await act<{ checkoutUrl: string }>(
                    token,
                    `/${id}/checkout`,
                  );
                  window.location.assign(attempt.checkoutUrl);
                })
              }
            >
              Pay via sandbox gateway
            </Button>
          </div>
        )}
      {role === "STUDENT" &&
        detail.attempts
          .filter((a) => a.status === "PROCESSING")
          .map((a) => (
            <div key={a._id} className="flex gap-2">
              <Button
                disabled={busy}
                onClick={() => action(`/attempts/${a._id}/refresh`)}
              >
                Check payment status
              </Button>
              <Button
                disabled={busy}
                onClick={() => action(`/attempts/${a._id}/cancel`)}
              >
                Cancel checkout
              </Button>
            </div>
          ))}
      {detail.settlement && (
        <>
          <p>
            {detail.settlement.method === "INSTALLMENT"
              ? `Deferred charge — installment ${detail.settlement.installmentReference}. This is not a paid receipt.`
              : `Transaction: ${detail.settlement.reference}`}
          </p>
          <Button
            disabled={busy}
            onClick={() => run(() => downloadReceipt(token, id))}
          >
            Download{" "}
            {detail.settlement.method === "INSTALLMENT"
              ? "deferred confirmation"
              : "receipt"}
          </Button>
        </>
      )}
      <RefreshButton
        label="Refresh details"
        className="self-start"
        disabled={busy}
        onClick={() => run(async () => onUpdate(await getDetail(token, id)))}
      />
      <h3 className="font-semibold">Decision and payment history</h3>
      <ol>
        {r.history.map((event, index) => (
          <li key={`${event.at}-${index}`}>
            {formatDateTime(event.at)} — {event.action}
            {event.note ? `: ${event.note}` : ""}
          </li>
        ))}
      </ol>
    </section>
  );
}
