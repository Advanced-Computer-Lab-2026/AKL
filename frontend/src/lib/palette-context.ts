import * as React from "react";

import type { PaletteId } from "@/lib/palettes";

export interface PaletteContextValue {
  palette: PaletteId;
  setPalette: (palette: PaletteId) => void;
}

export const PaletteContext = React.createContext<
  PaletteContextValue | undefined
>(undefined);
