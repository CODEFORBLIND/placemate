"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  IconAward,
  IconBriefcase,
  IconFileCheck,
  IconSettings,
  IconSparkles,
} from "@/components/icons";
import { AppShell, type NavItem } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { apiData } from "@/lib/client-api";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session } = useAuth();
  const [pendingOffers, setPendingOffers] = useState(0);

  useEffect(() => {
    if (
      session?.role !== "STUDENT" ||
      session.student?.profile_status !== "APPROVED"
    ) {
      return;
    }
    let active = true;
    apiData<{ id: number; status: string }[]>("/api/offers?limit=50")
      .then((list) => {
        if (active) {
          setPendingOffers(list.filter((o) => o.status === "PENDING").length);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session]);

  const navItems: NavItem[] = useMemo(
    () => [
      { href: "/student", label: "Drives", icon: IconBriefcase },
      {
        href: "/student/applications",
        label: "Applications",
        icon: IconFileCheck,
      },
      {
        href: "/student/offers",
        label: "Offers",
        icon: IconAward,
        badge: pendingOffers > 0 ? pendingOffers : undefined,
      },
      { href: "/student/ai", label: "Career Prep", icon: IconSparkles },
      { href: "/student/settings", label: "Settings", icon: IconSettings },
    ],
    [pendingOffers],
  );

  return (
    <AppShell
      allowedRole="STUDENT"
      portalLabel="Student"
      navItems={navItems}
    >
      {children}
    </AppShell>
  );
}
