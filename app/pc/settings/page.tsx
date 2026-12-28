"use client";

import React from "react";
import { PasswordSettingsCard } from "@/components/password-settings-card";

export default function PcSettingsPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
          Account settings
        </h1>
        <p className="mt-1 text-[14px] text-muted-foreground">
          Manage your Placement Cell coordinator password.
        </p>
      </div>
      <PasswordSettingsCard />
    </div>
  );
}
