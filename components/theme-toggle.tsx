"use client";

import React, { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { IconMoon, IconSun } from "@/components/icons";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

export function ModeToggle({
  className,
  showLabel = false,
  tone = "surface",
}: {
  className?: string;
  showLabel?: boolean;
  tone?: "surface" | "shell";
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant={tone === "shell" ? "shell-ghost" : "outline"}
      size={showLabel ? "sm" : "icon-sm"}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={cn(showLabel && "justify-start gap-2", className)}
    >
      {isDark ? (
        <IconSun className="h-4 w-4" />
      ) : (
        <IconMoon className="h-4 w-4" />
      )}
      {showLabel && (
        <span className="text-[13px]">
          {isDark ? "Light mode" : "Dark mode"}
        </span>
      )}
    </Button>
  );
}
