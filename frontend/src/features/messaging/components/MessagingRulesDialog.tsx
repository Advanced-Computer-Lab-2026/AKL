import { Info } from "lucide-react";
import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { Button } from "@/components/ui/button";

const RULES = [
  [
    "Who you can chat with",
    "Students chat with their current advisor, and everyone in a peer-tutoring session (the tutor and the students who booked it) shares that session's group chat.",
  ],
  [
    "Advisor chats",
    "You can send messages while your advisor is still your current, active advisor. After you are reassigned, the old chat stays readable but takes no new messages.",
  ],
  [
    "Session chats",
    "Open until 7 days after the session ends. A cancelled session's chat is closed.",
  ],
  [
    "Leaving and deleting",
    "Students can leave a chat (you stop receiving and sending, but can still read it) or delete it (it disappears for you only). Both are permanent. Advisors can't leave or delete.",
  ],
  [
    "Messages",
    "Up to 2000 characters. Messages can't be edited or deleted once sent.",
  ],
  [
    "Video calls",
    "Anyone in a chat can start or join its call (up to 15 people). Calls are never recorded or stored. Allow camera and microphone access when the browser asks.",
  ],
] as const;

/** The info button for the Messages page, and the dialog listing how messaging works. */
export function MessagingRulesDialog() {
  const [open, setOpen] = React.useState(false);
  const buttonRef = React.useRef<HTMLButtonElement>(null);

  return (
    <>
      <Button
        ref={buttonRef}
        variant="outline"
        size="icon-lg"
        aria-label="How messaging works"
        onClick={() => setOpen(true)}
      >
        <Info aria-hidden="true" />
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="How messaging works"
        returnFocusTo={buttonRef}
      >
        <dl className="flex flex-col gap-4">
          {RULES.map(([term, text]) => (
            <div key={term} className="flex flex-col gap-1">
              <dt className="font-semibold">{term}</dt>
              <dd className="text-sm text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </Dialog>
    </>
  );
}
