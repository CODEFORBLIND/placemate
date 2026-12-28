"use client";

import React from "react";
import {
  IconAward,
  IconBarChart,
  IconBriefcase,
  IconSettings,
  IconUsers,
} from "@/components/icons";
import { AppShell, type NavItem } from "@/components/app-shell";

const TPO_NAV: NavItem[] = [
  { href: "/tpo", label: "Ledger", icon: IconBarChart },
  { href: "/tpo/drives", label: "Drives", icon: IconBriefcase },
  { href: "/tpo/students", label: "Readiness", icon: IconUsers },
  { href: "/tpo/offers", label: "Offers & CSV", icon: IconAward },
  { href: "/tpo/settings", label: "Settings", icon: IconSettings },
];

export default function TpoLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      allowedRole="TPO_ADMIN"
      portalLabel="TPO"
      portalBadge="Read-only"
      navItems={TPO_NAV}
    >
      {children}
    </AppShell>
  );
}
