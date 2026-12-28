"use client";

import React, { useEffect, useMemo, useState } from "react";
import { IconAward } from "@/components/icons";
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
  internship_duration: number | null;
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

export default function PcOffersPage() {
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
    const declined = offers.filter((o) => o.status === "REJECTED").length;
    return { total: offers.length, accepted, pending, declined };
  }, [offers]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
          Issued offers
        </h1>
        <p className="mt-1 text-[14px] text-muted-foreground">
          Track student responses and joining schedules across all issued
          placement offers.
        </p>
      </div>

      <div className="dossier-surface grid grid-cols-2 divide-y divide-border overflow-hidden sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="text-[12px] text-muted-foreground">Total issued</div>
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
          <div className="text-[12px] text-muted-foreground">Declined</div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums text-muted-foreground">
            {loading ? "—" : summary.declined}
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
            <p className="text-[15.5px] font-semibold">No offers issued yet</p>
            <p className="text-[13.5px] text-muted-foreground">
              Issue offers directly from shortlisted or interviewing candidates
              in the Application Pipeline.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Company &amp; Role</TableHead>
                <TableHead className="text-right">Monthly pay</TableHead>
                <TableHead className="text-right">Joining date</TableHead>
                <TableHead className="text-right">Student response</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offers.map((offer) => (
                <TableRow key={offer.id}>
                  <TableCell>
                    <div className="text-[14.5px] font-semibold text-foreground">
                      {offer.student?.full_name ?? "—"}
                    </div>
                    <div className="mt-0.5 font-mono text-[12px] text-muted-foreground">
                      {offer.student?.roll_no ?? "—"} ·{" "}
                      {offer.student?.course_name}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-medium text-foreground">
                        {offer.role_offered}
                      </span>
                      {offer.is_ppo && <Badge variant="secondary">PPO</Badge>}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                      {offer.job?.company?.name ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-[13.5px] tabular-nums">
                    {offer.stipend
                      ? `₹ ${offer.stipend.toLocaleString("en-IN")}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-[12.5px] tabular-nums text-muted-foreground">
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
