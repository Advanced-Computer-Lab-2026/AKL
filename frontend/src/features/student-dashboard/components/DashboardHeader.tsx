import { Search } from "lucide-react";
import * as React from "react";
import { useNavigate } from "react-router";

import { useAuth } from "@/hooks/useAuth";

interface DashboardHeaderProps {
  /** "Thursday, 26 November · Week 11 of 14" */
  subtitle: string;
}

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

export function DashboardHeader({ subtitle }: DashboardHeaderProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");
  const firstName = user?.fullName.split(" ")[0] ?? "";

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    navigate(`/student/courses?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="flex flex-wrap items-center gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="font-heading text-3xl font-semibold">
          {greeting()}, {firstName}
        </h1>
        <p className="text-base text-muted-foreground tabular-nums">
          {subtitle}
        </p>
      </div>
      <form role="search" onSubmit={handleSearch} className="relative">
        <Search
          aria-hidden="true"
          className="absolute top-3.5 left-3 size-4 text-muted-foreground"
        />
        <input
          type="search"
          aria-label="Search my courses"
          placeholder="Search courses…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-11 w-60 rounded-container border border-input bg-card pr-3 pl-9 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </form>
      {/* Events don't exist yet: the draft's button is shown but disabled. */}
      <button
        type="button"
        disabled
        title="Adding events isn't available yet"
        className="h-11 cursor-not-allowed rounded-container bg-primary px-5 text-sm font-semibold text-primary-foreground"
      >
        Add event
      </button>
    </header>
  );
}
