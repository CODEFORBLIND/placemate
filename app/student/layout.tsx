"use client";

import React from "react";
import {
  Award,
  Briefcase,
  FileCheck2,
  Settings,
  Sparkles,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/app-shell";

const STUDENT_NAV: NavItem[] = [
  { href: "/student", label: "Jobs", icon: Briefcase },
  { href: "/student/applications", label: "Applications", icon: FileCheck2 },
  { href: "/student/offers", label: "Offers", icon: Award },
  { href: "/student/ai", label: "AI Career Studio", icon: Sparkles },
  { href: "/student/settings", label: "Settings", icon: Settings },
];

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppShell
      allowedRole="STUDENT"
      portalLabel="Student Portal"
      navItems={STUDENT_NAV}
    >
      {children}
    </AppShell>
  );
}
