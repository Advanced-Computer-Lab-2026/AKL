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

/** One course of the draft the extra hours can be charged to. */
export interface RequestCourse {
  offering: OptionOffering;
  hours: number;
  /** Failed or not attended before: charged at the higher rate. */
  isRepeated: boolean;
  rateCents: number;
}

/** A course the request covers, with the hours charged at its rate. */
export interface ChargedCourse extends RequestCourse {
  chargedHours: number;
}

interface UseExtraHoursRequestArgs {
  studentId: string;
  options: Options;
  /** Codes of courses the student failed or did not attend. */
  repeatedCodes: ReadonlySet<string>;
  onSubmitted: (request: HoursRequest) => void;
}

/**
 * Selection, totals and submission of an advisor's extra-hours request (#83).
 * Only the hours the draft is over the allowance are paid for, at the rate of
 * one draft course the advisor picks (any of them, whatever its length).
 * In the bachelor project's term every course is extra hours (Req 64), so the
 * request covers all of them, each charged for its own hours at its own rate.
 */
export function useExtraHoursRequest({
  studentId,
  options,
  repeatedCodes,
  onSubmitted,
}: UseExtraHoursRequestArgs) {
  const { token } = useAuth();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [note, setNote] = React.useState("");
  const { isSaving, error, submit } = useFormSubmit();

  const drafted = new Set(
    options.schedule?.entries.map((entry) => entry.offering) ?? [],
  );
  const courses: RequestCourse[] = options.offerings
    .filter(({ _id }) => drafted.has(_id))
    .map((offering) => {
      const isRepeated = repeatedCodes.has(offering.course.code);
      return {
        offering,
        hours: courseHours(offering),
        isRepeated,
        rateCents: isRepeated ? RATE_CENTS.REPEATED : RATE_CENTS.NEW,
      };
    })
    .sort((a, b) =>
      a.offering.course.code.localeCompare(b.offering.course.code),
    );

  const isBachelorTerm = options.allowance.hasBachelorProject === true;
  const draftHours = courses.reduce((sum, c) => sum + c.hours, 0);
  const allowance = options.allowance.standard;
  const graduatingWithinYear = isGraduatingWithinYear(
    options.assessment?.expectedGraduationDate,
  );
  const limit = hourLimit(allowance, graduatingWithinYear);
  // The extra hours: how far the draft is over the allowance (never below 0).
  const overAllowance = Math.max(0, draftHours - allowance);
  const chosen: ChargedCourse[] = isBachelorTerm
    ? courses.map((c) => ({ ...c, chargedHours: c.hours }))
    : courses
        .filter((c) => c.offering._id === selectedId)
        .map((c) => ({ ...c, chargedHours: overAllowance }));
  const amountCents = chosen.reduce(
    (sum, c) => sum + c.chargedHours * c.rateCents,
    0,
  );
  const problem =
    draftHours > limit
      ? `The draft totals ${draftHours} h, over the ${limit} h limit. Remove courses from the draft first.`
      : chosen.length === 0
        ? "Choose the course to charge the extra hours to."
        : null;

  /** Picks one course; picking it again clears the choice. All are fixed in the bachelor term. */
  const toggle = (offeringId: string, isOn: boolean) => {
    if (!isBachelorTerm) setSelectedId(isOn ? offeringId : null);
  };

  const send = () => {
    if (!token || problem) return;
    void submit(async () => {
      const request = await submitExtraHoursRequest(token, {
        studentId,
        termId: options.term._id,
        entries: chosen.map((c) => ({ offering: c.offering._id })),
        requestedHours: overAllowance,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onSubmitted(request);
    });
  };

  return {
    courses,
    chosen,
    selectedId,
    isBachelorTerm,
    toggle,
    note,
    setNote,
    hours: {
      allowance,
      limit,
      graduatingWithinYear,
      draft: draftHours,
      total: draftHours,
      requested: overAllowance,
    },
    amountCents,
    problem,
    overAllowance,
    isSaving,
    /** Why the server refused the request. */
    error,
    send,
  };
}
