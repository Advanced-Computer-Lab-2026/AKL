import * as React from "react";
import { ChevronDown, Pin, PinOff } from "lucide-react";
import { NavLink, useLocation } from "react-router";

import { Logo } from "@/components/Logo";
import { SettingsMenu } from "@/components/SettingsMenu";
import { NotificationMenu } from "@/features/notifications";
import type { Role, StudentProfile } from "@/lib/auth-types";
import {
  getNavItems,
  isHomeRoute,
  PROFILE_ROUTE,
  type NavItem,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";

export type SidebarMode = "auto" | "extended" | "minimized";

const ACTIVE_CLASSES =
  "bg-sidebar-accent font-semibold text-sidebar-accent-foreground";
const IDLE_CLASSES = "hover:bg-sidebar-muted text-sidebar-foreground";

interface AppSidebarProps {
  role: Role;
  studentType?: StudentProfile["studentType"];
  name: string;
  subtitle: string;
  mode: SidebarMode;
  onCycleMode: () => void;
  onLogout: () => void;
}

/** Stylized circular "A" icon representing Automatic (hover-responsive) mode. */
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

function getModeConfig(mode: SidebarMode) {
  switch (mode) {
    case "auto":
      return {
        icon: AutoModeIcon,
        label: "Sidebar: Automatic (hover to expand). Click to lock extended.",
        tooltip: "Sidebar: Automatic (hover to expand) — Click to lock extended",
      };
    case "extended":
      return {
        icon: Pin,
        label: "Sidebar: Locked extended. Click to lock minimized.",
        tooltip: "Sidebar: Locked extended — Click to lock minimized",
      };
    case "minimized":
      return {
        icon: PinOff,
        label: "Sidebar: Locked minimized. Click to return to automatic mode.",
        tooltip: "Sidebar: Locked minimized — Click for automatic mode",
      };
  }
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "U").toUpperCase();
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
}

function NavEntry({
  item,
  isExtended,
  nested,
}: {
  item: NavItem;
  isExtended: boolean;
  nested?: boolean;
}) {
  const Icon = item.icon;
  const base =
    "rounded-[10px] text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50";
  const layout = isExtended
    ? cn("flex items-center gap-3 px-3 py-2.5 text-left font-medium", nested && "pl-6")
    : "mx-auto flex size-10 items-center justify-center";
  const content = (
    <>
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      {isExtended && <span className="truncate">{item.label}</span>}
    </>
  );
  return item.to ? (
    <NavLink
      to={item.to}
      end={isHomeRoute(item.to)}
      title={item.label}
      className={({ isActive }) =>
        cn(base, layout, isActive ? ACTIVE_CLASSES : IDLE_CLASSES)
      }
    >
      {content}
    </NavLink>
  ) : (
    <button
      type="button"
      title={item.label}
      className={cn(base, layout, "hover:bg-sidebar-muted")}
    >
      {content}
    </button>
  );
}

/** Collapsible group; starts open when one of its pages is the current route. */
function NavGroup({ item }: { item: NavItem }) {
  const { pathname } = useLocation();
  const hasActive = item.children!.some(
    (c) => c.to && (pathname === c.to || pathname.startsWith(`${c.to}/`)),
  );
  const [open, setOpen] = React.useState(hasActive);
  const Icon = item.icon;
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-sidebar-ring/50",
          IDLE_CLASSES,
        )}
      >
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        <span className="flex-1 truncate">{item.label}</span>
        <ChevronDown
          className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      {open &&
        item.children!.map((child) => (
          <NavEntry key={child.label} item={child} isExtended nested />
        ))}
    </div>
  );
}

export function AppSidebar({
  role,
  studentType,
  name,
  subtitle,
  mode,
  onCycleMode,
  onLogout,
}: AppSidebarProps) {
  const [isHovered, setIsHovered] = React.useState(false);
  const [isFocused, setIsFocused] = React.useState(false);

  // Extended when explicitly locked in extended mode, or when in automatic mode and hovered or keyboard-focused.
  const isExtended =
    mode === "extended" || (mode === "auto" && (isHovered || isFocused));

  // Secondary controls (lock button, notification, theme) appear when maximized in any mode, or in minimized mode only.
  const showControls = isExtended || mode === "minimized";

  const { icon: ModeIcon, label: modeLabel, tooltip: modeTooltip } =
    getModeConfig(mode);

  const initials = React.useMemo(() => getInitials(name), [name]);

  const handleModeClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    // Blur button so clicks don't leave lingering focus that keeps the overlay open after mouse leaves
    e.currentTarget.blur();
    setIsFocused(false);
    onCycleMode();
  };

  return (
    <aside
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setIsFocused(false);
      }}
      onFocusCapture={(e) => {
        if (e.target.matches(":focus-visible")) {
          setIsFocused(true);
        }
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsFocused(false);
        }
      }}
      className={cn(
        "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex print:hidden",
        "transition-[width,box-shadow,padding] duration-200 ease-in-out overflow-x-hidden",
        isExtended
          ? "w-64 px-3.5 py-6"
          : "w-16 px-2 py-6",
        // When extended as an overlay in auto mode, cast a soft shadow over the underlying page content
        mode === "auto" && isExtended
          ? "shadow-2xl ring-1 ring-black/5 dark:ring-white/10"
          : "shadow-none",
      )}
    >
      {/* Header: Logo and Mode lock toggle */}
      <div
        className={cn(
          "flex items-center pb-4",
          isExtended ? "justify-between px-1" : "flex-col gap-3",
        )}
      >
        <Logo
          surface="sidebar"
          iconOnly={!isExtended}
          className={cn(isExtended ? "h-8 w-auto px-1" : "mx-auto h-7 w-auto")}
        />
        {showControls && (
          <button
            type="button"
            onClick={handleModeClick}
            aria-label={modeLabel}
            title={modeTooltip}
            className={cn(
              "rounded-lg p-2 text-sidebar-foreground transition-colors outline-none hover:bg-sidebar-muted focus-visible:ring-3 focus-visible:ring-sidebar-ring/50",
              mode === "extended" && "bg-sidebar-muted",
            )}
          >
            <ModeIcon className="size-5 shrink-0" />
          </button>
        )}
      </div>

      {/* Navigation items: Functional icons as placeholders when minimized, text next to icons when extended */}
      <nav
        aria-label="Main"
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden py-1"
      >
        {getNavItems(role, studentType).map((item) =>
          item.children ? (
            // Minimized sidebar has no room for headers, so groups show their links flat.
            isExtended ? (
              <NavGroup key={item.label} item={item} />
            ) : (
              item.children.map((child) => (
                <NavEntry key={child.label} item={child} isExtended={false} />
              ))
            )
          ) : (
            <NavEntry key={item.label} item={item} isExtended={isExtended} />
          ),
        )}
      </nav>

      {/* Footer: Profile picture & actions (only icons when minimized; text next to picture when extended) */}
      {isExtended ? (
        <div className="mt-auto flex items-center gap-1 rounded-xl bg-sidebar-muted p-1.5">
          <NavLink
            to={PROFILE_ROUTE}
            aria-label={`My Profile: ${name}, ${subtitle}`}
            title={`My Profile: ${name}, ${subtitle}`}
            className={({ isActive }) =>
              cn(
                "flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-sm leading-tight transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "hover:bg-sidebar-accent/50",
              )
            }
          >
            <div
              className="flex size-8 shrink-0 select-none items-center justify-center rounded-full bg-sidebar-accent font-heading text-xs font-semibold text-sidebar-foreground ring-1 ring-sidebar-border"
              aria-hidden="true"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <span aria-hidden="true" className="block truncate text-xs font-semibold leading-snug">
                {name}
              </span>
              <span aria-hidden="true" className="block truncate text-[11px] opacity-75">
                {subtitle}
              </span>
            </div>
          </NavLink>
          <NotificationMenu
            side="right"
            className="border-transparent bg-transparent text-sidebar-foreground hover:bg-sidebar-accent"
          />
          <SettingsMenu
            side="right"
            onLogout={onLogout}
            className="border-transparent bg-transparent text-sidebar-foreground hover:bg-sidebar-accent"
          />
        </div>
      ) : (
        <div className="mt-auto flex flex-col items-center gap-2 py-1">
          <NavLink
            to={PROFILE_ROUTE}
            aria-label={`My Profile: ${name}, ${subtitle}`}
            title={`My Profile: ${name}, ${subtitle}`}
            className={({ isActive }) =>
              cn(
                "flex size-10 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "hover:bg-sidebar-muted",
              )
            }
          >
            <div
              className="flex size-8 shrink-0 select-none items-center justify-center rounded-full bg-sidebar-accent font-heading text-xs font-semibold text-sidebar-foreground ring-1 ring-sidebar-border"
              aria-hidden="true"
            >
              {initials}
            </div>
          </NavLink>
          {showControls && (
            <>
              <NotificationMenu
                side="right"
                className="border-transparent bg-transparent text-sidebar-foreground hover:bg-sidebar-muted"
              />
              <SettingsMenu
                side="right"
                onLogout={onLogout}
                className="border-transparent bg-transparent text-sidebar-foreground hover:bg-sidebar-muted"
              />
            </>
          )}
        </div>
      )}
    </aside>
  );
}
