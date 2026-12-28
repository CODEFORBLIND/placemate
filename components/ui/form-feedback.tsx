"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { IconAlert, IconCheck, IconCheckCircle } from "@/components/icons";

/** Inline per-field validation message displayed directly beneath an input. */
export function FieldError({
  message,
  id,
}: {
  message?: string;
  id?: string;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 flex items-start gap-1.5 text-[12.5px] leading-snug text-destructive"
    >
      <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

/** Optional helper hint below an input when there is no error. */
export function FieldHint({
  children,
  hidden,
}: {
  children: React.ReactNode;
  hidden?: boolean;
}) {
  if (hidden) return null;
  return (
    <p className="mt-1 text-[12px] text-muted-foreground leading-snug">
      {children}
    </p>
  );
}

/** Returns border/ring error styling classes when a field has an error. */
export function fieldErrorClass(hasError?: boolean | string): string {
  return hasError
    ? "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15"
    : "";
}

/** Accessible banner for form-level errors or notices. */
export function FormAlert({
  type,
  message,
  details,
  className,
}: {
  type: "error" | "success" | "info";
  message: string;
  details?: string[];
  className?: string;
}) {
  const styles =
    type === "error"
      ? "border-destructive/30 bg-destructive/6 text-destructive"
      : type === "success"
        ? "border-emerald-600/25 bg-emerald-500/8 text-emerald-700 dark:text-emerald-400"
        : "border-border bg-muted text-foreground";

  const Icon = type === "success" ? IconCheckCircle : IconAlert;

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-[13.5px] leading-snug",
        styles,
        className,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{message}</p>
        {details && details.length > 0 && (
          <ul className="mt-1 list-disc pl-4 text-[12.5px] opacity-90 space-y-0.5">
            {details.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Minimal neutral horizontal stepper for multi-step forms. */
export function StepProgress({
  steps,
  currentStep,
  onStepClick,
}: {
  steps: { title: string; subtitle?: string }[];
  currentStep: number;
  onStepClick?: (index: number) => void;
}) {
  return (
    <ol
      aria-label="Progress"
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
    >
      {steps.map((step, index) => {
        const done = index < currentStep;
        const active = index === currentStep;
        const clickable = Boolean(onStepClick && index < currentStep);

        const content = (
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-md border px-3 py-2 text-left transition-colors",
              active
                ? "border-foreground/35 bg-card text-foreground"
                : done
                  ? "border-border bg-muted/40 text-foreground"
                  : "border-border/70 bg-background text-muted-foreground",
              clickable && "hover:border-foreground/30 cursor-pointer",
            )}
          >
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                done
                  ? "bg-foreground text-background"
                  : active
                    ? "bg-foreground text-background"
                    : "border border-border bg-background text-muted-foreground",
              )}
            >
              {done ? <IconCheck className="h-3 w-3" /> : index + 1}
            </span>
            <span className="truncate text-[13px] font-medium leading-tight">
              {step.title}
            </span>
          </div>
        );

        return (
          <li key={step.title}>
            {clickable ? (
              <button
                type="button"
                onClick={() => onStepClick?.(index)}
                className="w-full"
              >
                {content}
              </button>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ol>
  );
}
