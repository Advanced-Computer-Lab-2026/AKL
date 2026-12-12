import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { ChevronDown, Menu, X } from "lucide-react";
import * as React from "react";
import { NavLink, useLocation } from "react-router";

import { Logo } from "@/components/Logo";
import { LogoutButton } from "@/components/LogoutButton";
import { Button } from "@/components/ui/button";
import type { Role, StudentProfile } from "@/lib/auth-types";
import {
  getNavItems,
  isHomeRoute,
  PROFILE_ROUTE,
  type NavItem,
} from "@/lib/navigation";
import { withRememberedQuery } from "@/lib/listMemory";
import { cn } from "@/lib/utils";

interface MobileNavProps {
  role: Role;
  studentType?: StudentProfile["studentType"];
  name: string;
  subtitle: string;
}

const LINK =
  "flex min-h-11 items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-[15px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50";
const ACTIVE = "bg-sidebar-accent font-semibold text-sidebar-accent-foreground";
const IDLE = "text-sidebar-foreground hover:bg-sidebar-muted";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "U").toUpperCase();
  return (
    (parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")
  ).toUpperCase();
}

function DrawerLink({ item, nested }: { item: NavItem; nested?: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={withRememberedQuery(item.to!)}
      end={isHomeRoute(item.to!)}
      className={({ isActive }) =>
        cn(LINK, nested && "pl-7", isActive ? ACTIVE : IDLE)
      }
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span className="truncate">{item.label}</span>
    </NavLink>
  );
}

function DrawerGroup({ item }: { item: NavItem }) {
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
        className={cn(LINK, IDLE)}
      >
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        <span className="flex-1 truncate">{item.label}</span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>
      {open &&
        item.children!.map((child) =>
          child.to ? (
            <DrawerLink key={child.label} item={child} nested />
          ) : null,
        )}
    </div>
  );
}

/**
 * Menu button and slide-in drawer for small screens, where the sidebar is hidden.
 * Holds every page of the sidebar plus the profile link.
 */
export function MobileNav({
  role,
  studentType,
  name,
  subtitle,
}: MobileNavProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <BaseDialog.Root open={open} onOpenChange={setOpen}>
      <BaseDialog.Trigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label="Open menu"
            className="md:hidden"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </BaseDialog.Trigger>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-40 bg-foreground/40 transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none md:hidden" />
        <BaseDialog.Popup
          // Following any link in the drawer closes it.
          onClick={(event) => {
            if ((event.target as Element).closest("a")) setOpen(false);
          }}
          className="fixed inset-y-0 left-0 z-50 flex w-[min(20rem,calc(100vw-3rem))] flex-col bg-sidebar px-3.5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-sidebar-foreground shadow-2xl outline-none transition-transform duration-200 ease-out data-[ending-style]:-translate-x-full data-[starting-style]:-translate-x-full motion-reduce:transition-none md:hidden"
        >
          <div className="flex items-center justify-between px-1 pb-4">
            <BaseDialog.Title className="sr-only">Menu</BaseDialog.Title>
            <Logo surface="sidebar" className="h-8 w-auto px-1" />
            <BaseDialog.Close
              aria-label="Close menu"
              className="flex size-10 items-center justify-center rounded-lg transition-colors outline-none hover:bg-sidebar-muted focus-visible:ring-3 focus-visible:ring-sidebar-ring/50"
            >
              <X className="size-5" aria-hidden="true" />
            </BaseDialog.Close>
          </div>

          <nav
            aria-label="Main"
            className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain py-1"
          >
            {getNavItems(role, studentType).map((item) =>
              item.children ? (
                <DrawerGroup key={item.label} item={item} />
              ) : item.to ? (
                <DrawerLink key={item.label} item={item} />
              ) : null,
            )}
          </nav>

          <div className="mt-3 flex items-center gap-1 rounded-xl bg-sidebar-muted p-1.5">
            <NavLink
              to={PROFILE_ROUTE}
              className={({ isActive }) =>
                cn(
                  "flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-sm leading-tight transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50",
                  isActive
                    ? "bg-sidebar-profile-active text-sidebar-profile-active-foreground"
                    : "hover:bg-sidebar-accent/50",
                )
              }
            >
              <span
                className="flex size-9 shrink-0 select-none items-center justify-center rounded-full bg-sidebar-accent font-heading text-xs font-semibold text-sidebar-accent-foreground ring-1 ring-sidebar-border"
                aria-hidden="true"
              >
                {initialsOf(name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{name}</span>
                <span className="block truncate text-xs opacity-75">
                  {subtitle} · My profile
                </span>
              </span>
            </NavLink>
            <LogoutButton
              iconOnly
              className="border-transparent bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-failed"
            />
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
