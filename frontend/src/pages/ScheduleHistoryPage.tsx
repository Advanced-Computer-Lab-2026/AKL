import { useParams } from "react-router";

import { ScheduleHistoryView } from "@/features/schedule-history";

export function ScheduleHistoryPage() {
  const { studentId } = useParams();
  return <ScheduleHistoryView studentId={studentId} />;
}
