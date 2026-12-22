"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/components/auth-provider";

export default function LogoutPage() {
  const { clearSession } = useAuth();

  useEffect(() => {
    clearSession();
    fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(
      () => {},
    );
  }, [clearSession]);

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <Card className="w-full max-w-sm border-border bg-card shadow-none text-center">
        <CardHeader className="items-center space-y-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 text-primary">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">Signed out</CardTitle>
          <CardDescription>
            Your PlaceMate session has been closed cleanly.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Link href="/login" className="block">
            <Button className="w-full">Sign in again</Button>
          </Link>
          <Link href="/" className="block">
            <Button variant="ghost" className="w-full">
              Back to home
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
