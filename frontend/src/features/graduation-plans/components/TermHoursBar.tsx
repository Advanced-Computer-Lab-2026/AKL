import { HoursBar } from "@/components/HoursBar";

import type { PlanTerm } from "../api";

/**
 * Where the term's allowance comes from: "Standard for semester 9", with
 * approved extra hours when there are any. Nothing for Summer: its 12 h is
 * already in "of 12 h max".
 */
function allowedText(term: PlanTerm, isProbation: boolean) {
  if (term.season === "SUMMER") return "";
  if (term.allowedHours === null) return "No standard allowance defined";
  if (isProbation) {
    return `Semester ${term.semester} standard, 25% less on probation`;
  }
  return term.extraHours > 0
    ? `${term.standardHours} h standard + ${term.extraHours} h approved extra`
    : `Standard for semester ${term.semester}`;
}

interface TermHoursBarProps {
  term: PlanTerm;
  /** On probation, the allowance is already 25% below the standard (Req 59). */
  isProbation: boolean;
  hours: number;
  /** The most the term may hold when the plan is submitted (see termLimits). */
  limit: number | null;
  /** The most a draft may hold and still be saved (see termSaveLimits). */
  saveLimit: number | null;
}

/**
 * The selected term's hours against its limits (the shared HoursBar): marked
 * at the allowance when the graduation year allows more. The term in progress
 * follows its finalized schedule, so it never shows as over.
 */
export function TermHoursBar({
  term,
  isProbation,
  hours,
  limit,
  saveLimit,
}: TermHoursBarProps) {
  const isFixed = term.isCurrent;
  // The bar ends at the term's own limit: brown within the allowance, apricot
  // between the allowance and the limit (the last year), red above the limit.
  // Above it the draft still saves, up to the save limit (34 h in a Winter or
  // Spring), but the plan can't be submitted.
  const max = limit ?? Math.max(hours, 1);
  const allowed = term.allowedHours;
  const allowsMore = !isFixed && allowed !== null && allowed < max;
  const cannotSave = saveLimit !== null && hours > saveLimit;

  const detail = [
    allowedText(term, isProbation),
    allowsMore && `up to ${max} h in the graduation year`,
    isFixed && "from this term's finalized schedule",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <HoursBar
      hours={hours}
      max={max}
      allowed={allowed}
      isFixed={isFixed}
      label={isFixed ? `${hours} of ${max} h` : `${hours} of ${max} h max`}
      detail={detail}
      overMessage={
        cannotSave
          ? `Over the ${saveLimit}-hour limit. The draft can't be saved.`
          : `Over the ${max}-hour limit. The draft saves, but the plan can't be submitted.`
      }
    />
  );
}
