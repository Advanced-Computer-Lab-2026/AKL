import { History } from "lucide-react";
import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { Button } from "@/components/ui/button";

import type { ExtraHoursRequestRow } from "../types";
import { RequestHistory } from "./RequestHistory";

interface RequestHistoryButtonProps {
  request: ExtraHoursRequestRow;
}

/** #95 on the student's card: opens the request's history in a dialog. */
export function RequestHistoryButton({ request }: RequestHistoryButtonProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const hours = request.requestedHours;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
        <History aria-hidden="true" />
        History ({request.history.length})
      </Button>
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Request history"
        subtitle={`${hours} extra ${hours === 1 ? "hour" : "hours"}`}
      >
        <div className="text-sm">
          <RequestHistory request={request} />
        </div>
      </Dialog>
    </>
  );
}
