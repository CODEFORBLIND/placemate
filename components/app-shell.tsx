"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import { BrandMark } from "@/components/brand-mark";
import {
  useAuth,
  homeRouteForSession,
  type UserRole,
} from "@/components/auth-provider";
import { cn } from "@/lib/utils";

export type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
};

interface AppShellProps {
  allowedRole: UserRole;
  portalLabel: string;
  portalBadge?: string;
  navItems: NavItem[];
  children: React.ReactNode;
}

function initialsOf(name?: string | null, email?: string) {
  if (name?.trim()) {
    const parts = name.trim().split(/\s+/);
    return (parts[0][0] + (parts[1]?.[0] ?? parts[0][1] ?? "")).toUpperCase();
  }
  return (email?.slice(0, 2) ?? "PM").toUpperCase();
}

/**
 * Open-plane dark enterprise shell:
 * - Same #0a0a0b ground for sidebar and canvas, separated by a single 1px rule
 * - Zero redundant empty top bar on desktop; folds cleanly to a 48px bar on mobile
 * - Active nav indicated by brightness + subtle neutral pill (zero coloured chrome)
 */
export function AppShell({
  allowedRole,
  portalLabel,
  portalBadge,
  navItems,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, loading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace("/login");
      return;
    }
    if (session.role !== allowedRole) {
      router.replace(homeRouteForSession(session));
      return;
    }
    if (
      allowedRole === "STUDENT" &&
      (!session.student || session.student.profile_status !== "APPROVED")
    ) {
      router.replace("/onboarding");
    }
  }, [loading, session, allowedRole, router]);

  if (
    loading ||
    !session ||
    session.role !== allowedRole ||
    (allowedRole === "STUDENT" &&
      (!session.student || session.student.profile_status !== "APPROVED"))
  ) {
    return (
      <div className="flex min-h-screen bg-background">
        <div className="hidden w-[228px] border-r border-sidebar-border p-4 lg:block">
          <Skeleton className="mb-6 h-6 w-28" />
          <div className="space-y-1.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </div>
        <div className="flex-1 px-8 py-8 max-w-[1200px] space-y-6">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  const displayName = session.student?.full_name ?? session.user.email;
  const subLabel = session.student?.roll_no
    ? `${session.student.course_name} · ${session.student.roll_no}`
    : session.user.email;

  const isActive = (href: string) => {
    const rootHref = navItems[0]?.href;
    if (href === rootHref) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeNav = navItems.find((item) => isActive(item.href));

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-sidebar text-sidebar-foreground">
      <div>
        {/* Product identity + workspace scope */}
        <div className="px-4 pt-5 pb-4">
          <Link
            href={navItems[0]?.href ?? "/"}
            className="flex items-center gap-2.5"
          >
            <BrandMark />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-semibold tracking-tight text-foreground">
                  PlaceMate
                </span>
                {portalBadge && (
                  <span className="rounded-[4px] border border-[#2a2a30] px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground leading-none">
                    {portalBadge}
                  </span>
                )}
              </div>
              <div className="mt-0.5 truncate text-[12px] text-muted-foreground">
                SPPU CS · {portalLabel}
              </div>
            </div>
          </Link>
        </div>

        {/* Navigation links — brightness-based active state, zero coloured left bars */}
        <nav className="space-y-0.5 px-2.5 pt-2" aria-label={portalLabel}>
          {navItems.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex h-[34px] items-center justify-between rounded-[6px] px-2.5 text-[13px] transition-colors",
                  active
                    ? "bg-[#1a1a1f] font-medium text-white"
                    : "font-normal text-[#9a9aa4] hover:bg-[#141417] hover:text-[#e4e4e7]",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4",
                      active ? "text-white" : "text-[#7a7a85]",
                    )}
                  />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge !== 0 && (
                  <span className="rounded-[4px] bg-[#242429] px-1.5 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Account footer */}
      <div className="border-t border-sidebar-border px-3 py-3 space-y-1.5">
        <div className="flex items-center gap-2.5 px-1.5 py-1">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#2a2a30] bg-[#16161a] text-[11px] font-medium text-[#d4d4dc]">
            {initialsOf(session.student?.full_name, session.user.email)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-foreground leading-tight">
              {displayName}
            </div>
            <div className="truncate font-mono text-[11px] text-muted-foreground">
              {subLabel}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => router.push("/logout")}
          className="flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-[12px] text-muted-foreground transition-colors hover:bg-[#141417] hover:text-foreground"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-[228px] shrink-0 border-r border-sidebar-border lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[240px] max-w-[82vw] border-r border-sidebar-border">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-20 rounded-md p-1 text-muted-foreground hover:bg-[#1a1a1f] hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile-only compact 48px bar */}
        <header className="flex h-12 items-center justify-between border-b border-border bg-background px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <span className="text-[14px] font-semibold">
              {activeNav?.label ?? portalLabel}
            </span>
          </div>
          {portalBadge && (
            <span className="rounded-[4px] border border-[#2a2a30] px-1.5 py-0.5 text-[11px] text-muted-foreground">
              {portalBadge}
            </span>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
