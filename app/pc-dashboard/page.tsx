"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";

/** Legacy route redirector: sends each role to its dedicated portal. */
export default function LegacyDashboardRedirect() {
  const router = useRouter();
  const { session, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace("/login");
    } else {
      router.replace(homeRouteForSession(session));
    }
  }, [loading, session, router]);

  return null;
}
