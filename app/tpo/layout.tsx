"use client";

import React from "react";
import { Award, BarChart3, Briefcase, Settings, Users } from "lucide-react";
import { AppShell, type NavItem } from "@/components/app-shell";

const TPO_NAV: NavItem[] = [
  { href: "/tpo", label: "Placement Overview", icon: BarChart3 },
  { href: "/tpo/drives", label: "Placement Drives", icon: Briefcase },
  { href: "/tpo/students", label: "Student Readiness", icon: Users },
  { href: "/tpo/offers", label: "Offers & Outcomes", icon: Award },
  { href: "/tpo/settings", label: "Settings", icon: Settings },
];

export default function TpoLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      allowedRole="TPO_ADMIN"
      portalLabel="TPO Oversight"
      portalBadge="Read-only"
      navItems={TPO_NAV}
    >
      {children}
    </AppShell>
  );
}
