"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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
        <div className="hidden w-60 border-r border-sidebar-border bg-sidebar p-4 lg:block">
          <Skeleton className="mb-7 h-7 w-32" />
          <div className="space-y-1.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        </div>
        <div className="flex-1 p-8 space-y-6">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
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
        <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
          <Link
            href={navItems[0]?.href ?? "/"}
            className="flex items-center gap-2.5"
          >
            <BrandMark className="h-6 w-6" />
            <div className="leading-none">
              <div className="text-sm font-semibold tracking-tight text-foreground">
                PlaceMate
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                {portalLabel}
              </div>
            </div>
          </Link>
          {portalBadge && (
            <Badge
              variant="outline"
              className="border-border bg-secondary text-muted-foreground text-[10px] font-medium"
            >
              {portalBadge}
            </Badge>
          )}
        </div>

        <nav className="space-y-0.5 p-2.5" aria-label={portalLabel}>
          {navItems.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "group relative flex items-center justify-between rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground",
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-primary"
                  />
                )}
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4 transition-colors",
                      active
                        ? "text-blue-400"
                        : "text-muted-foreground group-hover:text-foreground",
                    )}
                  />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge !== 0 && (
                  <Badge
                    variant="secondary"
                    className="h-5 min-w-5 justify-center px-1.5 font-mono text-[11px] tabular-nums"
                  >
                    {item.badge}
                  </Badge>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-sidebar-border p-3 space-y-2">
        <div className="flex items-center gap-2.5 rounded-md px-1.5 py-1">
          <Avatar className="h-7 w-7">
            <AvatarFallback className="bg-secondary text-foreground text-[11px] font-medium border border-border">
              {initialsOf(session.student?.full_name, session.user.email)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-foreground leading-tight">
              {displayName}
            </div>
            <div className="truncate text-[11px] text-muted-foreground font-mono">
              {subLabel}
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-xs text-muted-foreground hover:text-foreground h-8"
          onClick={() => router.push("/logout")}
        >
          <LogOut className="mr-2 h-3.5 w-3.5" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-sidebar-border lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-60 max-w-[80vw] border-r border-sidebar-border">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3.5 z-20 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main content column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 text-sm">
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <span className="text-muted-foreground hidden sm:inline">
              {portalLabel}
            </span>
            <span className="text-border hidden sm:inline">/</span>
            <span className="font-medium text-foreground">
              {activeNav?.label ?? portalLabel}
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
            <span className="hidden md:inline font-mono">
              SPPU · Dept. of Computer Science
            </span>
            {portalBadge && (
              <Badge
                variant="outline"
                className="border-border bg-secondary text-foreground text-[11px]"
              >
                {portalBadge}
              </Badge>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
