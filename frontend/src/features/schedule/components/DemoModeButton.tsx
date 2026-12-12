import { FlaskConical } from "lucide-react";

import { Button } from "@/components/ui/button";

import { setDemoMode, useDemoSchedules } from "../demoSchedules";

/** Turns schedule demo mode on or off, next to the generate button. */
export function DemoModeButton() {
  const { isOn } = useDemoSchedules();
  return (
    <Button
      variant={isOn ? "default" : "outline"}
      aria-pressed={isOn}
      onClick={() => setDemoMode(!isOn)}
    >
      <FlaskConical aria-hidden />
      {isOn ? "Exit demo mode" : "Demo mode"}
    </Button>
  );
}
