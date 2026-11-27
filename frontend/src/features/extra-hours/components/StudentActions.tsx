import { useState } from "react";
import { Button } from "@/components/ui/button";
import { act, getOptions, searchStudents } from "../api";
import type { Entry, Options, StudentMatch } from "../types";
interface Props {
  token: string | null;
  role?: string;
  busy: boolean;
  run: (work: () => Promise<unknown>) => Promise<void>;
}
export function StudentActions({ token, role, busy, run }: Props) {
  const [student, setStudent] = useState("");
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<StudentMatch[] | null>(null);
  const [options, setOptions] = useState<Options | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");
  const find = () =>
    run(async () => {
      setMatches(await searchStudents(token, query.trim()));
    });
  const load = (id: string) =>
    run(async () => {
      setStudent(id);
      setOptions(await getOptions(token, id));
      setChosen([]);
      setMatches(null);
    });
  // Courses already ticked in the draft can be requested too (e.g. when the
  // draft is over the allowance); they keep their slots once settled.
  const drafted = (offering: string) =>
    options?.schedule?.entries.some((e) => e.offering === offering) ?? false;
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
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void find();
        }}
      >
        <label className="block">
          Advising student (name, email or student ID)
          <input
            className="ml-2 rounded border p-2"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy || !query.trim()}>
          Search
        </Button>
      </form>
      {matches &&
        (matches.length === 0 ? (
          <p>No active advising student matches.</p>
        ) : (
          <ul className="space-y-1">
            {matches.map((m) => (
              <li key={m.id}>
                <Button
                  variant={m.id === student ? "default" : "outline"}
                  disabled={busy}
                  onClick={() => void load(m.id)}
                >
                  {m.fullName}
                  {m.studentId && ` · ${m.studentId}`} · {m.email}
                </Button>
              </li>
            ))}
          </ul>
        ))}
      {options && (
        <>
          <p>
            {options.student.fullName} · {options.term.season} · Allowance{" "}
            {options.allowance.standard} hours ·{" "}
            {options.schedule?.workflowStatus || "No draft"}
          </p>
          {role === "ADVISOR" && options.isMine === false ? (
            <p className="text-sm text-muted-foreground">
              Only this student&apos;s assigned advisor can modify schedules or
              request extra hours for this student.
            </p>
          ) : (
            <>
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
                    The server checks eligibility. Courses already in the draft
                    keep their slots; assign slots for the others in the draft
                    editor after settlement.
                  </p>
                  <div className="max-h-64 overflow-auto">
                    {[...options.offerings]
                      // Drafted courses first: they are usually what pushes the
                      // draft over the allowance.
                      .sort(
                        (a, b) =>
                          Number(drafted(b._id)) - Number(drafted(a._id)),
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
                          hours){drafted(o._id) && " · in draft"}
                        </label>
                      ))}
                  </div>
                  <Button
                    disabled={
                      busy || !chosen.length || options.allowance.probation
                    }
                    onClick={submit}
                  >
                    Submit extra-hours request
                  </Button>
                </>
              )}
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
