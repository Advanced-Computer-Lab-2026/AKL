import * as React from "react";
import { ChevronDown } from "lucide-react";
import { NavLink, useLocation } from "react-router";

import { Logo } from "@/components/Logo";
import { LogoutButton } from "@/components/LogoutButton";
import { NotificationMenu } from "@/features/notifications";
import type { Role, StudentProfile } from "@/lib/auth-types";
import {
  getNavItems,
  isHomeRoute,
  PROFILE_ROUTE,
  type NavItem,
} from "@/lib/navigation";
import type { SidebarMode } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { withRememberedQuery } from "@/lib/listMemory";

export type { SidebarMode };

const ACTIVE_CLASSES =
  "bg-sidebar-accent font-semibold text-sidebar-accent-foreground";
const IDLE_CLASSES = "hover:bg-sidebar-muted text-sidebar-foreground";

interface AppSidebarProps {
  role: Role;
  studentType?: StudentProfile["studentType"];
  name: string;
  subtitle: string;
  mode: SidebarMode;
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "U").toUpperCase();
  return (
    (parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")
  ).toUpperCase();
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
    ? cn(
        "flex items-center gap-3 px-3 py-2.5 text-left font-medium",
        nested && "pl-6",
      )
    : "mx-auto flex size-10 items-center justify-center";
  const content = (
    <>
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      {isExtended && <span className="truncate">{item.label}</span>}
    </>
  );
  return item.to ? (
    <NavLink
      // Back to the section's list as it was left (search and filters), while still in it.
      to={withRememberedQuery(item.to)}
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

/**
 * Collapsible group; starts open when one of its pages is the current route.
 * In the collapsed sidebar it is just its icon.
 */
function NavGroup({
  item,
  isExtended,
}: {
  item: NavItem;
  isExtended: boolean;
}) {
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
        aria-expanded={isExtended && open}
        title={item.label}
        aria-label={item.label}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "rounded-[10px] text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-sidebar-ring/50",
          isExtended
            ? "flex items-center gap-3 px-3 py-2.5 text-left font-medium"
            : "mx-auto flex size-10 shrink-0 items-center justify-center",
          !isExtended && hasActive ? ACTIVE_CLASSES : IDLE_CLASSES,
        )}
      >
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        {isExtended && (
          <>
            <span className="flex-1 truncate">{item.label}</span>
            <ChevronDown
              className={cn(
                "size-4 shrink-0 transition-transform",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          </>
        )}
      </button>
      {isExtended &&
        open &&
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
}: AppSidebarProps) {
  const [isHovered, setIsHovered] = React.useState(false);
  const [isFocused, setIsFocused] = React.useState(false);

  // Extended when explicitly locked in extended mode, or when in automatic mode and hovered or keyboard-focused.
  const isExtended =
    mode === "extended" || (mode === "auto" && (isHovered || isFocused));

  // Secondary controls (notification) appear when maximized in any mode, or in minimized mode only.
  const showControls = isExtended || mode === "minimized";

  const initials = React.useMemo(() => getInitials(name), [name]);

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
        isExtended ? "w-64 px-3.5 py-6" : "w-16 px-2 py-6",
        // When extended as an overlay in auto mode, cast a soft shadow over the underlying page content
        mode === "auto" && isExtended
          ? "shadow-2xl ring-1 ring-black/5 dark:ring-white/10"
          : "shadow-none",
      )}
    >
      {/* Header: Logo */}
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
      </div>

      {/* Navigation items: Functional icons as placeholders when minimized, text next to icons when extended */}
      <nav
        aria-label="Main"
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden py-1"
      >
        {getNavItems(role, studentType).map((item) =>
          item.children ? (
            // The locked minimized sidebar never expands, so there groups show their links flat.
            mode !== "minimized" ? (
              <NavGroup key={item.label} item={item} isExtended={isExtended} />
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
              className="flex size-8 shrink-0 select-none items-center justify-center rounded-full bg-course-1 font-heading text-xs font-semibold text-course-1-foreground ring-1 ring-sidebar-border"
              aria-hidden="true"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <span
                aria-hidden="true"
                className="block truncate text-xs font-semibold leading-snug"
              >
                {name}
              </span>
              <span aria-hidden="true" className="block text-[11px] opacity-75">
                {subtitle}
              </span>
            </div>
          </NavLink>
          <NotificationMenu
            side="right"
            className="border-transparent bg-transparent text-sidebar-foreground hover:bg-sidebar-accent"
          />
          <LogoutButton
            iconOnly
            className="border-transparent bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-failed"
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
              className="flex size-8 shrink-0 select-none items-center justify-center rounded-full bg-course-1 font-heading text-xs font-semibold text-course-1-foreground ring-1 ring-sidebar-border"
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
              <LogoutButton
                iconOnly
                className="border-transparent bg-transparent text-sidebar-foreground hover:bg-sidebar-muted hover:text-failed"
              />
            </>
          )}
        </div>
      )}
    </aside>
  );
}
