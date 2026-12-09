import * as React from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";

import { cancelPartnerRequest, endPartnership, respondToPartner } from "../api";
import { usePeerAction } from "../hooks/usePeerAction";
import type { Partnership, PartnersOverview } from "../types";
import { PartnershipCard } from "./PartnershipCard";

interface PartnerListsProps {
  overview: PartnersOverview;
  onChange: () => void;
}

/** Requests waiting for the student, their partners, and requests they sent. */
export function PartnerLists({ overview, onChange }: PartnerListsProps) {
  const { run, isBusy } = usePeerAction();
  const [ending, setEnding] = React.useState<Partnership | null>(null);
  const firstName = (p: Partnership) => p.partner.fullName.split(" ")[0];

  const respond = (p: Partnership, decision: "ACCEPTED" | "DECLINED") =>
    run(
      (token) => respondToPartner(token, p.id, decision),
      decision === "ACCEPTED"
        ? `You and ${firstName(p)} are study partners. Your emails are now shared.`
        : "Request declined.",
      onChange,
    );

  return (
    <>
      {overview.incoming.length > 0 && (
        <SectionCard title="Asking to partner with you">
          <ul className="flex flex-col gap-3">
            {overview.incoming.map((p) => (
              <PartnershipCard
                key={p.id}
                partnership={p}
                actions={
                  <>
                    <Button size="lg" variant="outline" disabled={isBusy} onClick={() => respond(p, "DECLINED")}>
                      Decline
                    </Button>
                    <Button size="lg" variant="approve" disabled={isBusy} onClick={() => respond(p, "ACCEPTED")}>
                      Accept
                    </Button>
                  </>
                }
              />
            ))}
          </ul>
        </SectionCard>
      )}
      {overview.active.length > 0 && (
        <SectionCard title="Your study partners">
          <ul className="flex flex-col gap-3">
            {overview.active.map((p) => (
              <PartnershipCard
                key={p.id}
                partnership={p}
                actions={
                  <Button size="lg" variant="ghost" onClick={() => setEnding(p)}>
                    End partnership
                  </Button>
                }
              />
            ))}
          </ul>
        </SectionCard>
      )}
      {overview.outgoing.length > 0 && (
        <SectionCard title="Requests you sent">
          <ul className="flex flex-col gap-3">
            {overview.outgoing.map((p) => (
              <PartnershipCard
                key={p.id}
                partnership={p}
                actions={
                  <Button
                    size="lg"
                    variant="ghost"
                    disabled={isBusy}
                    onClick={() => run((token) => cancelPartnerRequest(token, p.id), "Request cancelled.", onChange)}
                  >
                    Cancel request
                  </Button>
                }
              />
            ))}
          </ul>
        </SectionCard>
      )}
      {ending && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setEnding(null)}
          title={`End your partnership with ${ending.partner.fullName}?`}
          description="You stop being listed as partners. You can ask each other again later."
          confirmLabel="End partnership"
          isBusy={isBusy}
          onConfirm={() =>
            run((token) => endPartnership(token, ending.id), "Partnership ended.", () => {
              setEnding(null);
              onChange();
            })
          }
        />
      )}
    </>
  );
}
