"use client";

import React from "react";
import {
  Award,
  Briefcase,
  ClipboardCheck,
  FileCheck2,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/app-shell";

const PC_NAV: NavItem[] = [
  { href: "/pc", label: "Overview", icon: LayoutDashboard },
  { href: "/pc/approvals", label: "Approval Queue", icon: ClipboardCheck },
  { href: "/pc/drives", label: "Drives & Companies", icon: Briefcase },
  { href: "/pc/applications", label: "Applications", icon: FileCheck2 },
  { href: "/pc/offers", label: "Offers", icon: Award },
  { href: "/pc/students", label: "Students", icon: Users },
  { href: "/pc/settings", label: "Settings", icon: Settings },
];

export default function PcLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      allowedRole="PC_MEMBER"
      portalLabel="Placement Cell"
      portalBadge="PC"
      navItems={PC_NAV}
    >
      {children}
    </AppShell>
  );
}
