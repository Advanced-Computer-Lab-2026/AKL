export const PALETTES = [
  {
    id: "espresso",
    label: "Espresso sidebar",
    description: "Dark brown sidebar on cream. The default.",
  },
  {
    id: "light",
    label: "Light sidebar",
    description: "Cream sidebar on a pale sage page.",
  },
  {
    id: "sage",
    label: "Sage sidebar",
    description: "Fresh green sidebar on cream.",
  },
  {
    id: "dark",
    label: "Dark mode",
    description: "Espresso page with lighter brown cards.",
  },
] as const;

export type PaletteId = (typeof PALETTES)[number]["id"];

export const DEFAULT_PALETTE: PaletteId = "espresso";
export const PALETTE_STORAGE_KEY = "palette";

export function isPaletteId(value: string | null): value is PaletteId {
  return PALETTES.some((palette) => palette.id === value);
}
