import { PageHeader } from "@/components/PageHeader";
import { CampusMapView } from "@/features/campus-map";

/** Loaded on demand from App.tsx: the 3D map brings three.js with it. */
export function CampusMapPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Campus map"
        description="Find any room on the GUC campus."
      />
      <CampusMapView />
    </div>
  );
}
