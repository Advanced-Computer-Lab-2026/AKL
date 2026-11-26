import { Pin, PinOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSidebarMode, type SidebarMode } from "@/lib/preferences";

/** Stylized circular "A" icon representing Automatic (hover-responsive) sidebar mode. */
function AutoModeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d="M8 16L12 7.5L16 16" />
      <path d="M9.5 13H14.5" />
    </svg>
  );
}

function getSidebarModeMeta(mode: SidebarMode) {
  switch (mode) {
    case "auto":
      return {
        label: "Automatic",
        description:
          "Minimizes automatically and expands as an overlay on hover.",
        icon: AutoModeIcon,
      };
    case "extended":
      return {
        label: "Extended",
        description: "Always locked open alongside page content.",
        icon: Pin,
      };
    case "minimized":
      return {
        label: "Collapsed",
        description: "Always locked in compact icon-only mode.",
        icon: PinOff,
      };
  }
}

export function SidebarModeSetting() {
  const { mode, cycleMode } = useSidebarMode();
  const sidebarMeta = getSidebarModeMeta(mode);
  const SidebarModeIcon = sidebarMeta.icon;

  return (
    <div className="flex flex-col justify-between gap-4 pt-6 sm:flex-row sm:items-center">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-foreground">Sidebar size</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {sidebarMeta.description} Click to cycle between automatic, extended,
          and collapsed.
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={cycleMode}
        className="min-w-36 shrink-0 justify-center gap-2 font-medium capitalize"
      >
        <SidebarModeIcon className="size-4 shrink-0" />
        <span>{sidebarMeta.label}</span>
      </Button>
    </div>
  );
}
