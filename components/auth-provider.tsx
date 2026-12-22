"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { apiData } from "@/lib/client-api";
import type { Database } from "@/types/database";

export type UserRole = "STUDENT" | "PC_MEMBER" | "TPO_ADMIN";

export type StudentProfile = Database["public"]["Tables"]["students"]["Row"];

export type AuthSession = {
  user: {
    id: number;
    email: string;
    isActive: boolean;
  };
  student: StudentProfile | null;
  isPc: boolean;
  isApproved: boolean;
  role: UserRole;
};

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  refresh: () => Promise<AuthSession | null>;
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function resolveRole(student: StudentProfile | null): UserRole {
  if (student?.pc_role === "COORDINATOR") return "TPO_ADMIN";
  if (student?.pc_role === "MEMBER") return "PC_MEMBER";
  return "STUDENT";
}

export function homeRouteForSession(session: AuthSession): string {
  if (session.role === "TPO_ADMIN") return "/tpo";
  if (session.role === "PC_MEMBER") return "/pc";
  if (!session.student || session.student.profile_status !== "APPROVED") {
    return "/onboarding";
  }
  return "/student";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (): Promise<AuthSession | null> => {
    try {
      const data = await apiData<{
        user: { id: number; email: string; isActive: boolean };
        student: StudentProfile | null;
        isPc: boolean;
        isApproved: boolean;
      }>("/api/auth/me");

      const resolved: AuthSession = {
        ...data,
        role: resolveRole(data.student),
      };
      setSession(resolved);
      return resolved;
    } catch {
      setSession(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const clearSession = useCallback(() => {
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, loading, refresh, clearSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
