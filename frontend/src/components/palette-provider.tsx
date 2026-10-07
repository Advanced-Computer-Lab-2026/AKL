import * as React from "react";

import { PaletteContext } from "@/lib/palette-context";
import {
  DEFAULT_PALETTE,
  PALETTE_STORAGE_KEY,
  isPaletteId,
  type PaletteId,
} from "@/lib/palettes";

function readStoredPalette(): PaletteId {
  try {
    const stored = localStorage.getItem(PALETTE_STORAGE_KEY);
    if (isPaletteId(stored)) {
      return stored;
    }
  } catch {
    // Storage can be blocked (private mode); fall back to the default.
  }

  return DEFAULT_PALETTE;
}

export function PaletteProvider({ children }: { children: React.ReactNode }) {
  const [palette, setPaletteState] =
    React.useState<PaletteId>(readStoredPalette);

  React.useEffect(() => {
    document.documentElement.dataset.palette = palette;
  }, [palette]);

  const setPalette = React.useCallback((next: PaletteId) => {
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, next);
    } catch {
      // Not persisting is fine; the choice still applies for this session.
    }
    setPaletteState(next);
  }, []);

  const value = React.useMemo(
    () => ({ palette, setPalette }),
    [palette, setPalette],
  );

  return (
    <PaletteContext.Provider value={value}>{children}</PaletteContext.Provider>
  );
}
