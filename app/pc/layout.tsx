"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  IconAward,
  IconBriefcase,
  IconCheckList,
  IconDashboard,
  IconFileCheck,
  IconSettings,
  IconUsers,
} from "@/components/icons";
import { AppShell, type NavItem } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { apiData } from "@/lib/client-api";

export default function PcLayout({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [pendingApprovals, setPendingApprovals] = useState(0);

  useEffect(() => {
    if (session?.role !== "PC_MEMBER") return;
    let active = true;
    apiData<{ pendingApprovals: number }>("/api/dashboard/stats")
      .then((stats) => {
        if (active) setPendingApprovals(stats.pendingApprovals ?? 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session]);

  const navItems: NavItem[] = useMemo(
    () => [
      { href: "/pc", label: "Overview", icon: IconDashboard },
      {
        href: "/pc/approvals",
        label: "Approvals",
        icon: IconCheckList,
        badge: pendingApprovals > 0 ? pendingApprovals : undefined,
      },
      { href: "/pc/drives", label: "Drives", icon: IconBriefcase },
      { href: "/pc/applications", label: "Pipeline", icon: IconFileCheck },
      { href: "/pc/offers", label: "Offers", icon: IconAward },
      { href: "/pc/students", label: "Students", icon: IconUsers },
      { href: "/pc/settings", label: "Settings", icon: IconSettings },
    ],
    [pendingApprovals],
  );

  return (
    <AppShell
      allowedRole="PC_MEMBER"
      portalLabel="Placement Cell"
      navItems={navItems}
    >
      {children}
    </AppShell>
  );
}
