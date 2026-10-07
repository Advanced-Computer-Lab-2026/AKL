import * as React from "react";

import { PaletteContext } from "@/lib/palette-context";

export function usePalette() {
  const context = React.useContext(PaletteContext);

  if (context === undefined) {
    throw new Error("usePalette must be used within a PaletteProvider");
  }

  return context;
}
