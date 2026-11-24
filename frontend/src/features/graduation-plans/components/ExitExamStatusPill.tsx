import { StatusPill } from "@/components/StatusPill";

import type { ExitExamStatus } from "../api";
import { EXIT_EXAM_STATUS_LABEL } from "../exitExamLabels";

const TONE = { PENDING: "default", APPROVED: "on", REJECTED: "off" } as const;

/** An exit-exam request's status, in the site's status pill colours. */
export function ExitExamStatusPill({ status }: { status: ExitExamStatus }) {
  return (
    <StatusPill tone={TONE[status]}>
      {EXIT_EXAM_STATUS_LABEL[status]}
    </StatusPill>
  );
}
