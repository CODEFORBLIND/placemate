"use client";

import React, { useEffect, useMemo, useState } from "react";
import { IconAward, IconDownload } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/feedback";
import { FormAlert } from "@/components/ui/form-feedback";
import { StatusBadge, formatDate } from "@/components/status-badges";
import { apiData, ApiError } from "@/lib/client-api";

type OfferRow = {
  id: number;
  role_offered: string;
  stipend: number | null;
  is_ppo: boolean;
  joining_date: string | null;
  offered_on: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  student: {
    id: number;
    full_name: string;
    roll_no: string;
    course_name: string;
  } | null;
  job: {
    id: number;
    title: string;
    company: { id: number; name: string } | null;
  } | null;
};

export default function TpoOffersPage() {
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiData<OfferRow[]>("/api/offers?limit=100");
        setOffers(data);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : "Could not load offers.",
        );
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const summary = useMemo(() => {
    const accepted = offers.filter((o) => o.status === "ACCEPTED").length;
    const pending = offers.filter((o) => o.status === "PENDING").length;
    const stipends = offers
      .map((o) => o.stipend)
      .filter((v): v is number => typeof v === "number" && v > 0);
    const avgPay =
      stipends.length > 0
        ? Math.round(stipends.reduce((a, b) => a + b, 0) / stipends.length)
        : null;
    return { total: offers.length, accepted, pending, avgPay };
  }, [offers]);

  const exportCsv = () => {
    const header = [
      "Student",
      "Roll No",
      "Course",
      "Company",
      "Role Offered",
      "Monthly Pay (INR)",
      "PPO",
      "Offered On",
      "Joining Date",
      "Status",
    ];
    const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = offers.map((o) =>
      [
        o.student?.full_name ?? "",
        o.student?.roll_no ?? "",
        o.student?.course_name ?? "",
        o.job?.company?.name ?? "",
        o.role_offered,
        o.stipend ? String(o.stipend) : "",
        o.is_ppo ? "Yes" : "No",
        o.offered_on,
        o.joining_date ?? "",
        o.status,
      ]
        .map(escape)
        .join(","),
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `placemate-offers-${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
            Offers &amp; reports
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Departmental offer register with one-click CSV export for
            university reporting.
          </p>
        </div>
        <Button
          size="sm"
          disabled={offers.length === 0}
          onClick={exportCsv}
        >
          <IconDownload className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <div className="dossier-surface grid grid-cols-2 divide-y divide-border overflow-hidden sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="text-[12px] text-muted-foreground">Total offers</div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums">
            {loading ? "—" : summary.total}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[12px] text-muted-foreground">Accepted</div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums text-primary">
            {loading ? "—" : summary.accepted}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[12px] text-muted-foreground">
            Awaiting decision
          </div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums text-amber-700 dark:text-amber-400">
            {loading ? "—" : summary.pending}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[12px] text-muted-foreground">
            Avg monthly pay
          </div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums">
            {loading
              ? "—"
              : summary.avgPay
                ? `₹${summary.avgPay.toLocaleString("en-IN")}`
                : "—"}
          </div>
        </div>
      </div>

      {error && <FormAlert type="error" message={error} />}

      <div className="dossier-surface overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : offers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-5 space-y-2">
            <IconAward className="h-7 w-7 text-muted-foreground" />
            <p className="text-[15.5px] font-semibold">No offers recorded</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Company &amp; Role</TableHead>
                <TableHead>Monthly pay</TableHead>
                <TableHead>Issued on</TableHead>
                <TableHead>Joining</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offers.map((offer) => (
                <TableRow key={offer.id}>
                  <TableCell>
                    <div className="text-[14.5px] font-semibold">
                      {offer.student?.full_name ?? "—"}
                    </div>
                    <div className="mt-0.5 font-mono text-[12px] text-muted-foreground">
                      {offer.student?.roll_no ?? "—"} ·{" "}
                      {offer.student?.course_name}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-medium">
                        {offer.role_offered}
                      </span>
                      {offer.is_ppo && (
                        <Badge
                          variant="outline"
                          className="border-primary/30 bg-primary/10 text-primary text-[11px] h-5 px-2"
                        >
                          PPO
                        </Badge>
                      )}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                      {offer.job?.company?.name ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-[13.5px] tabular-nums">
                    {offer.stipend
                      ? `₹ ${offer.stipend.toLocaleString("en-IN")}`
                      : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-[12.5px] tabular-nums text-muted-foreground">
                    {formatDate(offer.offered_on)}
                  </TableCell>
                  <TableCell className="font-mono text-[12.5px] tabular-nums text-muted-foreground">
                    {formatDate(offer.joining_date)}
                  </TableCell>
                  <TableCell className="text-right">
                    <StatusBadge
                      status={offer.status}
                      labelOverride={
                        offer.status === "REJECTED" ? "Declined" : undefined
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
