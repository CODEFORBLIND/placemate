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
 * Scaled enterprise workspace shell:
 * - 264px sidebar with comfortable 42px nav targets and 15px labels
 * - Cobalt accent used architecturally on brand mark and active nav focus
 * - Generous 1360px canvas for clear readability on laptops and projectors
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
        <div className="hidden w-[264px] border-r border-sidebar-border p-5 lg:block">
          <Skeleton className="mb-8 h-8 w-36" />
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        </div>
        <div className="flex-1 px-10 py-10 max-w-[1360px] space-y-6">
          <Skeleton className="h-9 w-60" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-72 w-full" />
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
        <div className="border-b border-sidebar-border px-5 py-5">
          <Link
            href={navItems[0]?.href ?? "/"}
            className="flex items-center gap-3"
          >
            <BrandMark className="h-8 w-8" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[16px] font-semibold tracking-tight text-foreground">
                  PlaceMate
                </span>
                {portalBadge && (
                  <span className="rounded-[4px] border border-[#3b82f6]/35 bg-[#131d33] px-1.5 py-0.5 text-[11px] font-medium text-[#60a5fa] leading-none">
                    {portalBadge}
                  </span>
                )}
              </div>
              <div className="mt-0.5 truncate text-[13px] text-muted-foreground">
                SPPU CS · {portalLabel}
              </div>
            </div>
          </Link>
        </div>

        <nav className="space-y-1 px-3 pt-4" aria-label={portalLabel}>
          {navItems.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex h-[42px] items-center justify-between rounded-md border px-3 text-[15px] transition-colors",
                  active
                    ? "border-[#2563eb]/35 bg-[#141a29] font-medium text-white"
                    : "border-transparent font-normal text-[#a0a0ae] hover:bg-[#14151c] hover:text-foreground",
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      "h-[18px] w-[18px]",
                      active ? "text-[#60a5fa]" : "text-[#7c7c8c]",
                    )}
                  />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge !== 0 && (
                  <span className="rounded-[4px] bg-[#1e263b] px-2 py-0.5 text-[12px] font-medium text-[#93c5fd] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-sidebar-border p-4 space-y-2">
        <div className="flex items-center gap-3 px-1.5 py-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#2c354f] bg-[#141926] text-[12px] font-semibold text-[#93c5fd]">
            {initialsOf(session.student?.full_name, session.user.email)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-medium text-foreground leading-tight">
              {displayName}
            </div>
            <div className="truncate font-mono text-[12px] text-muted-foreground">
              {subLabel}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => router.push("/logout")}
          className="flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-[#161720] hover:text-foreground"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-[264px] shrink-0 border-r border-sidebar-border lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[264px] max-w-[85vw] border-r border-sidebar-border">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-20 rounded-md p-1.5 text-muted-foreground hover:bg-[#1a1a22] hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex h-14 items-center justify-between border-b border-border bg-background px-4 lg:hidden">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-[16px] font-semibold">
              {activeNav?.label ?? portalLabel}
            </span>
          </div>
          {portalBadge && (
            <span className="rounded-[4px] border border-[#3b82f6]/35 bg-[#131d33] px-2 py-0.5 text-[12px] text-[#60a5fa]">
              {portalBadge}
            </span>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-5 py-7 sm:px-8 lg:px-10 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
