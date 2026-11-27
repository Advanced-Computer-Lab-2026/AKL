import { cn } from "@/lib/utils";

type StreakTier = "dark" | "dayOne" | "alight" | "red" | "blue";

interface StreakCardProps {
  streak: number;
}

interface TierConfig {
  label: string;
  description: string;
  badgeClass: string;
  outerFill: string;
  innerFill: string;
  coreFill: string;
  showFlame: boolean;
  isAnimated: boolean;
}

function tierOf(streak: number): StreakTier {
  if (streak <= 0) return "dark";
  if (streak === 1) return "dayOne";
  if (streak <= 3) return "alight";
  if (streak <= 7) return "red";
  return "blue";
}

const TIER_CONFIG: Record<StreakTier, TierConfig> = {
  dark: {
    label: "Unlit",
    description: "Log in on consecutive days to light your streak.",
    badgeClass: "bg-muted text-muted-foreground",
    outerFill: "fill-[var(--streak-dark-outer)]",
    innerFill: "fill-[var(--streak-dark-core)]",
    coreFill: "fill-[var(--jd-bark-800)]",
    showFlame: false,
    isAnimated: false,
  },
  dayOne: {
    label: "Started",
    description: "Logged in today! Log in tomorrow to ignite your streak.",
    badgeClass: "bg-muted text-muted-foreground",
    outerFill: "fill-[var(--streak-dark-outer)]",
    innerFill: "fill-[var(--streak-dark-core)]",
    coreFill: "fill-[var(--jd-bark-800)]",
    showFlame: false,
    isAnimated: false,
  },
  alight: {
    label: "Alight",
    description: "Your streak is lit! Reach 4 days to ignite the red fire.",
    badgeClass: "bg-pill-urgent text-pill-urgent-foreground",
    outerFill: "fill-[var(--streak-alight-outer)]",
    innerFill: "fill-[var(--streak-alight-inner)]",
    coreFill: "fill-[var(--streak-alight-core)]",
    showFlame: true,
    isAnimated: true,
  },
  red: {
    label: "Red fire",
    description: "Burning bright! Keep going past 7 days for blue fire.",
    badgeClass: "bg-failed text-failed-foreground",
    outerFill: "fill-[var(--streak-red-outer)]",
    innerFill: "fill-[var(--streak-red-inner)]",
    coreFill: "fill-[var(--streak-red-core)]",
    showFlame: true,
    isAnimated: true,
  },
  blue: {
    label: "Blue fire",
    description: "Unstoppable streak! Your flame is burning hottest blue.",
    badgeClass: "bg-sky-600 text-white",
    outerFill: "fill-[var(--streak-blue-outer)]",
    innerFill: "fill-[var(--streak-blue-inner)]",
    coreFill: "fill-[var(--streak-blue-core)]",
    showFlame: true,
    isAnimated: true,
  },
};

function FlameIllustration({ config }: { config: TierConfig }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="size-24 shrink-0 overflow-visible sm:size-28"
    >
      {config.isAnimated && (
        <>
          <circle
            cx="21"
            cy="22"
            r="2.2"
            className={cn(config.innerFill, "streak-spark-a")}
          />
          <circle
            cx="44"
            cy="19"
            r="1.8"
            className={cn(config.coreFill, "streak-spark-b")}
          />
        </>
      )}
      <path
        d="M33.5 6C34 15.5 45 22 45 34.5C45 45.2 38.5 54 32 54C21.5 54 15 46.2 15 35.5C15 26 21 20 23.5 14C24.8 18.8 27 21.5 28.5 22.5C27.8 16.2 29.8 10.5 33.5 6Z"
        className={cn(
          config.outerFill,
          config.isAnimated && "streak-flame-outer",
        )}
      />
      <path
        d="M32.5 19C33.5 25.5 40 29.5 40 37.5C40 44.8 36 51 31.5 51C24.5 51 20.5 45.8 20.5 38.5C20.5 32.5 24 28 26 23.5C26.8 26.8 28.3 28.5 29.4 29.2C29 24.8 30.2 21.5 32.5 19Z"
        className={cn(
          config.innerFill,
          config.isAnimated && "streak-flame-inner",
        )}
      />
      <path
        d="M31.5 33C32.5 37 35.5 39.5 35.5 43.5C35.5 47.4 33.4 50.5 31 50.5C27.5 50.5 25.5 47.6 25.5 43.8C25.5 40 28.2 36.5 31.5 33Z"
        className={cn(
          config.coreFill,
          config.isAnimated && "streak-flame-core",
        )}
      />
    </svg>
  );
}

/** Shows the student's consecutive daily login streak with tier flames. */
export function StreakCard({ streak }: StreakCardProps) {
  const safeStreak = Math.max(0, Math.floor(streak));
  const tier = tierOf(safeStreak);
  const config = TIER_CONFIG[tier];

  return (
    <section
      aria-label="Login streak"
      className="flex min-h-0 flex-col rounded-2xl border border-border bg-secondary p-5 text-secondary-foreground transition-colors sm:p-6"
    >
      <header className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-semibold">Login streak</h2>
        <span
          className={cn(
            "inline-flex rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap",
            config.badgeClass,
          )}
        >
          {config.label}
        </span>
      </header>

      <div className="flex flex-1 flex-col justify-center gap-4">
        <div className="flex items-center gap-4">
          {config.showFlame && <FlameIllustration config={config} />}
          <p className="font-heading text-5xl leading-none font-semibold tabular-nums">
            {safeStreak}{" "}
            <span className="font-sans text-xl font-normal opacity-80">
              {safeStreak === 1 ? "day" : "days"}
            </span>
          </p>
        </div>
        <p className="text-base leading-snug opacity-90">
          {config.description}
        </p>
      </div>
    </section>
  );
}
