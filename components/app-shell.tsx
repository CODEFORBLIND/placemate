"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/feedback";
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
        <div className="hidden w-64 border-r border-sidebar-border bg-sidebar p-5 lg:block">
          <Skeleton className="mb-8 h-8 w-36" />
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        </div>
        <div className="flex-1 p-8 space-y-6">
          <Skeleton className="h-8 w-56" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  const displayName = session.student?.full_name ?? session.user.email;
  const subLabel =
    session.student?.roll_no
      ? `${session.student.course_name} • ${session.student.roll_no}`
      : session.user.email;

  const isActive = (href: string) => {
    const rootHref = navItems[0]?.href;
    if (href === rootHref) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-sidebar text-sidebar-foreground">
      <div>
        <div className="flex items-center justify-between border-b border-sidebar-border px-5 py-4">
          <Link href={navItems[0]?.href ?? "/"} className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-semibold text-sm">
              PM
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-foreground">
                PlaceMate
              </div>
              <div className="text-xs text-muted-foreground">{portalLabel}</div>
            </div>
          </Link>
          {portalBadge && (
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/10 text-primary text-[11px]"
            >
              {portalBadge}
            </Badge>
          )}
        </div>

        <nav className="space-y-1 p-3" aria-label={portalLabel}>
          {navItems.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4",
                      active ? "text-primary" : "text-muted-foreground",
                    )}
                  />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge !== 0 && (
                  <Badge
                    variant="secondary"
                    className="h-5 px-1.5 font-mono text-[11px] tabular-nums"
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
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">
              {initialsOf(session.student?.full_name, session.user.email)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-foreground">
              {displayName}
            </div>
            <div className="truncate text-xs text-muted-foreground font-mono">
              {subLabel}
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-muted-foreground hover:text-foreground"
          onClick={() => router.push("/logout")}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] border-r border-sidebar-border">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3.5 z-20 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm lg:hidden">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <span className="text-sm font-semibold">PlaceMate</span>
          </div>
          {portalBadge && (
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/10 text-primary text-[11px]"
            >
              {portalBadge}
            </Badge>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
