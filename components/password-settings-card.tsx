"use client";

import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  FieldError,
  FieldHint,
  FormAlert,
  fieldErrorClass,
} from "@/components/ui/form-feedback";
import { IconLoader } from "@/components/icons";
import { apiRequest } from "@/lib/client-api";
import {
  extractApiErrors,
  validateForm,
  type FieldErrors,
} from "@/lib/form-validation";
import { changePasswordSchema } from "@/schemas/auth.schema";

export function PasswordSettingsCard() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [success, setSuccess] = useState<string | null>(null);

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = validateForm(changePasswordSchema, {
      oldPassword,
      newPassword,
    });
    const nextErrors: FieldErrors = parsed.ok ? {} : { ...parsed.errors };

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Re-enter your new password to confirm";
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError(
        Object.keys(nextErrors).length > 1
          ? `Please fix the ${Object.keys(nextErrors).length} highlighted fields below.`
          : Object.values(nextErrors)[0],
      );
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Password updated successfully.");
    } catch (err) {
      const parsedErr = extractApiErrors(err);
      setFieldErrors(parsedErr.fieldErrors);
      setError(parsedErr.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dossier-surface p-6 sm:p-7 space-y-5">
      <div className="border-b border-border pb-4">
        <h2 className="text-[16px] font-semibold">Change password</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Use at least 8 characters including both a letter and a number.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="max-w-md space-y-4">
        {error && <FormAlert type="error" message={error} />}
        {success && <FormAlert type="success" message={success} />}

        <div>
          <Label htmlFor="oldPassword">Current password</Label>
          <Input
            id="oldPassword"
            type="password"
            value={oldPassword}
            onChange={(e) => {
              setOldPassword(e.target.value);
              clearFieldError("oldPassword");
            }}
            aria-invalid={Boolean(fieldErrors.oldPassword)}
            className={`mt-1.5 ${fieldErrorClass(fieldErrors.oldPassword)}`}
          />
          <FieldError message={fieldErrors.oldPassword} />
        </div>

        <div>
          <Label htmlFor="newPassword">New password</Label>
          <Input
            id="newPassword"
            type="password"
            placeholder="At least 8 characters with a letter & number"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              clearFieldError("newPassword");
            }}
            aria-invalid={Boolean(fieldErrors.newPassword)}
            className={`mt-1.5 ${fieldErrorClass(fieldErrors.newPassword)}`}
          />
          <FieldError message={fieldErrors.newPassword} />
          <FieldHint hidden={Boolean(fieldErrors.newPassword)}>
            Example: PlaceMate2026
          </FieldHint>
        </div>

        <div>
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <Input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              clearFieldError("confirmPassword");
            }}
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            className={`mt-1.5 ${fieldErrorClass(fieldErrors.confirmPassword)}`}
          />
          <FieldError message={fieldErrors.confirmPassword} />
        </div>

        <Button type="submit" disabled={saving}>
          {saving && <IconLoader className="h-4 w-4 animate-spin" />}
          Update password
        </Button>
      </form>
    </div>
  );
}
