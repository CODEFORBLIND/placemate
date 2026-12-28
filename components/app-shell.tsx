"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { IconCancel, IconLogout, IconMenu } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import { BrandMark } from "@/components/brand-mark";
import { ModeToggle } from "@/components/theme-toggle";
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
      <div className="min-h-screen bg-background">
        <div className="h-14 border-b border-shell-border bg-shell" />
        <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-6">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-96 w-full" />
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

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Committed Deep Botanical Pine Top Studio Command Bar */}
      <header className="sticky top-0 z-40 h-14 border-b border-shell-border bg-shell text-shell-foreground">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand + Role Context */}
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="shell-ghost"
              size="icon-sm"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden"
            >
              {mobileOpen ? (
                <IconCancel className="h-4 w-4" />
              ) : (
                <IconMenu className="h-4 w-4" />
              )}
            </Button>

            <Link
              href={navItems[0]?.href ?? "/"}
              className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shell-foreground/30 rounded-[6px]"
            >
              <BrandMark className="h-7 w-7 text-shell-foreground" />
              <div className="flex items-center gap-2">
                <span className="text-[15.5px] font-semibold tracking-[-0.02em] text-shell-foreground">
                  PlaceMate
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full border border-shell-border bg-shell-accent/80 px-2 py-0.5 text-[11.5px] font-medium text-shell-muted leading-none">
                  {portalBadge ? `${portalLabel} · ${portalBadge}` : portalLabel}
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Horizontal Workspace Navigation */}
          <nav
            aria-label={portalLabel}
            className="hidden h-full items-center gap-1 lg:flex overflow-x-auto"
          >
            {navItems.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative flex h-full items-center gap-2 px-3 text-[13.5px] whitespace-nowrap transition-colors",
                    active
                      ? "font-medium text-shell-foreground"
                      : "font-normal text-shell-muted hover:text-shell-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-[#34D399]" : "text-shell-muted/85",
                    )}
                  />
                  <span>{item.label}</span>
                  {item.badge !== undefined &&
                    item.badge !== 0 &&
                    item.badge !== "" && (
                      <span className="rounded-full bg-[#24A880]/20 border border-[#34D399]/35 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#6EE7B7] leading-none tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  {active && (
                    <span className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-t-full bg-[#34D399]" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: User Identity + Theme + Sign Out */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden xl:flex items-center gap-2.5 pr-1">
              <div className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-shell-border bg-shell-accent font-mono text-[11px] font-semibold text-shell-foreground">
                {initialsOf(session.student?.full_name, session.user.email)}
              </div>
              <div className="text-right leading-tight max-w-[160px]">
                <div className="truncate text-[13px] font-medium text-shell-foreground">
                  {displayName}
                </div>
                <div className="truncate font-mono text-[11px] text-shell-muted">
                  {subLabel}
                </div>
              </div>
            </div>

            <div className="hidden xl:block h-5 w-px bg-shell-border" />

            <ModeToggle tone="shell" />

            <Button
              type="button"
              variant="shell-ghost"
              size="sm"
              onClick={() => router.push("/logout")}
              className="gap-1.5 px-2.5"
              title="Sign out"
            >
              <IconLogout className="h-4 w-4" />
              <span className="hidden sm:inline text-[13px]">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-x-0 top-14 bottom-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 top-14 bg-[#071410]/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 border-b border-shell-border bg-shell px-4 py-4 text-shell-foreground shadow-xl">
            <div className="mb-3 flex items-center gap-2.5 rounded-[7px] border border-shell-border bg-shell-accent/60 px-3 py-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-shell-border bg-shell font-mono text-[11.5px] font-semibold text-shell-foreground">
                {initialsOf(session.student?.full_name, session.user.email)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-medium">
                  {displayName}
                </div>
                <div className="truncate font-mono text-[11.5px] text-shell-muted">
                  {subLabel}
                </div>
              </div>
            </div>

            <nav className="space-y-1" aria-label={portalLabel}>
              {navItems.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex h-10 items-center justify-between rounded-[6px] px-3 text-[14px] transition-colors",
                      active
                        ? "bg-shell-accent font-medium text-shell-foreground"
                        : "text-shell-muted hover:bg-shell-accent/50 hover:text-shell-foreground",
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          "h-4 w-4",
                          active ? "text-[#34D399]" : "text-shell-muted",
                        )}
                      />
                      {item.label}
                    </span>
                    {item.badge !== undefined &&
                      item.badge !== 0 &&
                      item.badge !== "" && (
                        <span className="rounded-full bg-[#24A880]/20 border border-[#34D399]/35 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#6EE7B7]">
                          {item.badge}
                        </span>
                      )}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Full-Width Mineral Alabaster Workspace */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
        {children}
      </main>
    </div>
  );
}
