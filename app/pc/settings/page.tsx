"use client";

import React from "react";
import { PasswordSettingsCard } from "@/components/password-settings-card";

export default function PcSettingsPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your Placement Cell account password.
        </p>
      </div>
      <PasswordSettingsCard />
    </div>
  );
}
