"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { IconCheckCircle } from "@/components/icons";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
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
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="h-14 border-b border-shell-border bg-shell text-shell-foreground">
        <div className="mx-auto flex h-full max-w-[1360px] items-center px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark className="h-7 w-7 text-shell-foreground" />
            <span className="text-[15.5px] font-semibold tracking-[-0.02em]">
              PlaceMate
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-5">
        <div className="dossier-surface w-full max-w-sm p-7 text-center space-y-5">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <IconCheckCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-[20px] font-semibold tracking-tight">
              You’ve signed out
            </h1>
            <p className="text-[13.5px] text-muted-foreground">
              Your PlaceMate session has ended cleanly.
            </p>
          </div>
          <div className="space-y-2 pt-1">
            <Link href="/login" className="block">
              <Button className="w-full">Sign in again</Button>
            </Link>
            <Link href="/" className="block">
              <Button variant="outline" className="w-full">
                Return to home
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
