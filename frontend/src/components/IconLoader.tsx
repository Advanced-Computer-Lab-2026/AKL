import { cn } from "@/lib/utils";

interface IconLoaderProps {
  /** What is loading, e.g. "Loading students". Read out by screen readers. */
  label: string;
  /** Use "sm" for a small part of a card or dialog. */
  size?: "sm" | "md";
}

/** The Jadwal J drawing itself, shown while a table, section or dialog loads. */
export function IconLoader({ label, size = "md" }: IconLoaderProps) {
  return (
    <div
      role="status"
      className={cn(
        "grid place-items-center text-foreground",
        size === "md" ? "py-12" : "py-3",
      )}
    >
      <span className="sr-only">{label}</span>
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="210 184.5 150 150"
        className={size === "md" ? "size-16" : "size-10"}
      >
        <path
          className="icon-loader-bar"
          d="M 276.99 194.32 L 322.41 194.32 C 326.82 194.32 329.02 196.52 329.02 200.93 L 329.02 209.18 L 291.03 209.18 C 284.42 209.18 280.02 211.66 277.82 216.62 C 276.71 218.82 275.34 219.64 273.69 219.09 C 272.04 218.54 271.21 217.17 271.21 214.96 L 271.21 201.75 C 271.21 196.80 273.14 194.32 276.99 194.32 Z"
        />
        <path
          className="icon-loader-stroke"
          pathLength={1}
          transform="matrix(0.825872 0 0 0.825872 269.55672 194.318686)"
          d="M 62 12 L 62 100 C 62 134 42 148 12 148 C -4 148 -16 142 -24 132"
        />
        <path
          className="icon-loader-dot"
          d="M 292.68 262.04 L 303.42 273.60 L 292.68 285.16 L 281.95 273.60 Z"
        />
      </svg>
    </div>
  );
}
