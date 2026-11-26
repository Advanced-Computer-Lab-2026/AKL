import type { PaletteId } from "@/lib/palettes";

/** Large visual preview illustration of a theme palette. */
export function ThemePreview({ id }: { id: PaletteId }) {
  return (
    <div
      data-palette={id}
      aria-hidden="true"
      className="flex h-32 w-full overflow-hidden rounded-lg border border-border bg-background shadow-2xs sm:h-36"
    >
      {/* Simulated Sidebar */}
      <div className="flex w-1/4 flex-col justify-between border-r border-sidebar-border bg-sidebar p-2.5">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-sidebar-foreground/80" />
            <span className="h-1.5 w-8 rounded-full bg-sidebar-foreground/60" />
          </div>
          <div className="mt-1 flex flex-col gap-1.5">
            <span className="h-2 w-full rounded-sm bg-sidebar-accent" />
            <span className="h-2 w-4/5 rounded-sm bg-sidebar-foreground/25" />
            <span className="h-2 w-3/4 rounded-sm bg-sidebar-foreground/25" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-md bg-sidebar-muted p-1">
          <span className="size-2.5 shrink-0 rounded-full bg-sidebar-accent" />
          <span className="h-1.5 w-full rounded-full bg-sidebar-foreground/40" />
        </div>
      </div>

      {/* Simulated Main Workspace */}
      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <div className="flex items-center justify-between">
          <span className="h-2.5 w-2/5 rounded-sm bg-foreground/75" />
          <span className="h-3 w-8 rounded-full bg-pill" />
        </div>
        <div className="grid flex-1 grid-cols-2 gap-2">
          <div className="flex flex-col justify-between rounded-md border border-border bg-card p-2">
            <span className="h-2 w-3/4 rounded-sm bg-course-1" />
            <span className="h-2 w-full rounded-sm bg-course-2" />
            <span className="h-1.5 w-1/2 rounded-sm bg-muted-foreground/30" />
          </div>
          <div className="flex flex-col justify-between rounded-md border border-border bg-card p-2">
            <span className="h-2 w-4/5 rounded-sm bg-course-3" />
            <span className="h-1.5 w-full rounded-sm bg-muted-foreground/30" />
            <span className="h-2 w-2/5 self-end rounded-sm bg-primary" />
          </div>
        </div>
      </div>
    </div>
  );
}
