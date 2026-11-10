import { useState } from "react";
import { Button } from "@/components/ui/button";
import { act, getOptions } from "../api";
import type { Entry, Options } from "../types";
interface Props {
  token: string | null;
  role?: string;
  busy: boolean;
  run: (work: () => Promise<unknown>) => Promise<void>;
}
export function StudentActions({ token, role, busy, run }: Props) {
  const [student, setStudent] = useState("");
  const [options, setOptions] = useState<Options | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");
  const load = () =>
    run(async () => {
      setOptions(await getOptions(token, student));
      setChosen([]);
    });
  const submit = () =>
    run(async () => {
      if (!options) return;
      const entries: Entry[] = chosen.map((offering) => ({ offering }));
      const requestedHours = options.offerings
        .filter((o) => chosen.includes(o._id))
        .reduce(
          (n, o) =>
            n +
            o.course.lectureHours +
            o.course.tutorialHours +
            o.course.labHours,
          0,
        );
      await act(token, "/", {
        studentId: student,
        termId: options.term._id,
        entries,
        requestedHours,
        ...(note ? { note } : {}),
      });
      setChosen([]);
    });
  return (
    <section className="space-y-3 rounded-xl border p-5">
      <h2 className="text-xl font-semibold">Student workflow</h2>
      <label className="block">
        Student record ID (from the student details URL)
        <input
          className="ml-2 rounded border p-2"
          value={student}
          onChange={(e) => {
            setStudent(e.target.value);
            setOptions(null);
          }}
        />
      </label>
      <Button disabled={busy || !/^[a-f\d]{24}$/i.test(student)} onClick={load}>
        Load student
      </Button>
      {options && (
        <>
          <p>
            {options.student.fullName} · {options.term.season} · Allowance{" "}
            {options.allowance.standard} hours ·{" "}
            {options.schedule?.workflowStatus || "No draft"}
          </p>
          <label className="block">
            Reason / evidence
            <textarea
              className="block w-full rounded border p-2"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy || !note.trim()}
              onClick={() =>
                run(async () => {
                  await act(token, `/students/${student}/reopen`, { note });
                  setOptions(await getOptions(token, student));
                })
              }
            >
              Reopen processed schedule
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await act(token, `/students/${student}/process`);
                  setOptions(await getOptions(token, student));
                })
              }
            >
              Process review-ready schedule
            </Button>
          </div>
          {role === "ADVISOR" && (
            <>
              <h3 className="font-semibold">Request additional courses</h3>
              <p>
                The server checks eligibility. Assign lecture/tutorial/lab slots
                in the draft editor after settlement.
              </p>
              <div className="max-h-64 overflow-auto">
                {options.offerings
                  .filter(
                    (o) =>
                      !options.schedule?.entries.some(
                        (e) => e.offering === o._id,
                      ),
                  )
                  .map((o) => (
                    <label key={o._id} className="block">
                      <input
                        type="checkbox"
                        checked={chosen.includes(o._id)}
                        onChange={(e) =>
                          setChosen(
                            e.target.checked
                              ? [...chosen, o._id]
                              : chosen.filter((id) => id !== o._id),
                          )
                        }
                      />{" "}
                      {o.course.code} — {o.course.name} (
                      {o.course.lectureHours +
                        o.course.tutorialHours +
                        o.course.labHours}{" "}
                      hours)
                    </label>
                  ))}
              </div>
              <Button
                disabled={busy || !chosen.length || options.allowance.probation}
                onClick={submit}
              >
                Submit extra-hours request
              </Button>
            </>
          )}
          {role === "COORDINATOR" && (
            <>
              <label className="block">
                Graduation date / installment due date
                <input
                  className="ml-2 rounded border p-2"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <Button
                disabled={busy || !date || !note.trim()}
                onClick={() =>
                  run(() =>
                    act(
                      token,
                      `/students/${student}/assessment`,
                      {
                        termId: options.term._id,
                        expectedGraduationDate: new Date(
                          `${date}T12:00:00Z`,
                        ).toISOString(),
                        evidence: note,
                      },
                      "PUT",
                    ),
                  )
                }
              >
                Save graduation evidence
              </Button>
              <label className="block">
                University installment reference
                <input
                  className="ml-2 rounded border p-2"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </label>
              <Button
                disabled={busy || !date || !reference.trim()}
                onClick={() =>
                  run(() =>
                    act(token, `/students/${student}/installments`, {
                      reference,
                      dueDate: new Date(`${date}T12:00:00Z`).toISOString(),
                    }),
                  )
                }
              >
                Add university installment
              </Button>
            </>
          )}
        </>
      )}
    </section>
  );
}
