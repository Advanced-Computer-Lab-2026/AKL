import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { submitExtraHoursRequest } from "../api";
import {
  courseHours,
  hourLimit,
  isGraduatingWithinYear,
  RATE_CENTS,
} from "../requestRules";
import type { HoursRequest, OptionOffering, Options } from "../types";

/** One course the advisor may ask extra hours for. */
export interface RequestCourse {
  offering: OptionOffering;
  hours: number;
  /** Already ticked in the draft: it adds no hours to the schedule's total. */
  isInDraft: boolean;
  /** Failed or not attended before: charged at the higher rate. */
  isRepeated: boolean;
  rateCents: number;
}

interface UseExtraHoursRequestArgs {
  studentId: string;
  options: Options;
  /** Offerings the student may take; null lists every offering. */
  eligibleOfferings: ReadonlySet<string> | null;
  /** Codes of courses the student failed or did not attend. */
  repeatedCodes: ReadonlySet<string>;
  onSubmitted: (request: HoursRequest) => void;
}

/** Why the selection can't be sent yet, or null when it can. */
function selectionProblem(
  count: number,
  total: number,
  allowance: number,
  limit: number,
) {
  if (count === 0) return "Choose at least one course.";
  if (total <= allowance)
    return `The schedule would total ${total} h, within the ${allowance} h allowance. Add these courses to the draft instead.`;
  if (total > limit)
    return `The schedule would total ${total} h, over the ${limit} h limit. Choose fewer courses.`;
  return null;
}

/** Selection, totals and submission of an advisor's extra-hours request (#83). */
export function useExtraHoursRequest({
  studentId,
  options,
  eligibleOfferings,
  repeatedCodes,
  onSubmitted,
}: UseExtraHoursRequestArgs) {
  const { token } = useAuth();
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(
    new Set(),
  );
  const [note, setNote] = React.useState("");
  const { isSaving, error, submit } = useFormSubmit();

  const drafted = new Set(
    options.schedule?.entries.map((entry) => entry.offering) ?? [],
  );
  const courses: RequestCourse[] = options.offerings
    .filter(
      ({ _id }) =>
        drafted.has(_id) || !eligibleOfferings || eligibleOfferings.has(_id),
    )
    .map((offering) => {
      const isRepeated = repeatedCodes.has(offering.course.code);
      return {
        offering,
        hours: courseHours(offering),
        isInDraft: drafted.has(offering._id),
        isRepeated,
        rateCents: isRepeated ? RATE_CENTS.REPEATED : RATE_CENTS.NEW,
      };
    })
    // Drafted courses first: they are usually what pushes it over the allowance.
    .sort(
      (a, b) =>
        Number(b.isInDraft) - Number(a.isInDraft) ||
        a.offering.course.code.localeCompare(b.offering.course.code),
    );

  const chosen = courses.filter((c) => selected.has(c.offering._id));
  const draftHours = courses
    .filter((c) => c.isInDraft)
    .reduce((sum, c) => sum + c.hours, 0);
  const addedHours = chosen
    .filter((c) => !c.isInDraft)
    .reduce((sum, c) => sum + c.hours, 0);
  const totalHours = draftHours + addedHours;
  const requestedHours = chosen.reduce((sum, c) => sum + c.hours, 0);
  const amountCents = chosen.reduce((sum, c) => sum + c.hours * c.rateCents, 0);
  const allowance = options.allowance.standard;
  const graduatingWithinYear = isGraduatingWithinYear(
    options.assessment?.expectedGraduationDate,
  );
  const limit = hourLimit(allowance, graduatingWithinYear);
  // How far the draft already is over the allowance: its courses can only be
  // charged as extra hours when it is, and only up to that many hours.
  const overAllowance = Math.max(0, draftHours - allowance);
  const draftPicked = chosen
    .filter((c) => c.isInDraft)
    .reduce((sum, c) => sum + c.hours, 0);
  // Hours of draft courses still to tick to cover the overage.
  const draftLeft = Math.max(0, overAllowance - draftPicked);
  // The longest draft course that can still be ticked: what's left of the
  // overage or, when no unticked draft course is that short, the shortest of
  // them (e.g. 4 h courses for 3 h over), so the overage can still be covered.
  const draftUnticked = courses
    .filter((c) => c.isInDraft && !selected.has(c.offering._id))
    .map((c) => c.hours);
  const draftMax =
    draftLeft === 0 || draftUnticked.length === 0
      ? 0
      : draftUnticked.some((h) => h <= draftLeft)
        ? draftLeft
        : Math.min(...draftUnticked);
  // How many hours can still be added before the limit.
  const room = Math.max(0, limit - totalHours);
  /**
   * A course can be ticked unless it's more than is left: of the overage for
   * the draft's courses, or of the room under the limit for the others.
   */
  const fits = (course: RequestCourse) =>
    selected.has(course.offering._id) ||
    course.hours <= (course.isInDraft ? draftMax : room);
  const problem =
    selectionProblem(chosen.length, totalHours, allowance, limit) ??
    (draftLeft > 0
      ? draftMax > draftLeft
        ? `No draft course is ${draftLeft} h, so tick a ${draftMax} h one to cover the ${overAllowance} h over the allowance.`
        : `Tick ${draftLeft} more ${draftLeft === 1 ? "hour" : "hours"} of draft courses to cover the ${overAllowance} h over the allowance.`
      : null);

  const toggle = (offeringId: string, isOn: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (isOn) next.add(offeringId);
      else next.delete(offeringId);
      return next;
    });

  const send = () => {
    if (!token || problem) return;
    void submit(async () => {
      const request = await submitExtraHoursRequest(token, {
        studentId,
        termId: options.term._id,
        entries: chosen.map((c) => ({ offering: c.offering._id })),
        requestedHours,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onSubmitted(request);
    });
  };

  return {
    courses,
    chosen,
    selected,
    toggle,
    note,
    setNote,
    hours: {
      allowance,
      limit,
      graduatingWithinYear,
      draft: draftHours,
      total: totalHours,
      requested: requestedHours,
    },
    amountCents,
    problem,
    overAllowance,
    draftPicked,
    draftLeft,
    draftMax,
    room,
    fits,
    isSaving,
    /** Why the server refused the request. */
    error,
    send,
  };
}
