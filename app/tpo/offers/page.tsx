"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Award, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/feedback";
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
          <h1 className="text-2xl font-semibold tracking-tight">
            Offers &amp; Placement Outcomes
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Read-only record of all student offers across drives, ready for
            departmental reporting.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={offers.length === 0}
          onClick={exportCsv}
        >
          <Download className="mr-1.5 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Card className="border-border bg-card shadow-none overflow-hidden">
        {loading ? (
          <CardContent className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        ) : offers.length === 0 ? (
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <Award className="h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-sm font-medium">No offers recorded yet</p>
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Company &amp; Role</TableHead>
                <TableHead>Monthly Pay</TableHead>
                <TableHead>Offered On</TableHead>
                <TableHead>Joining</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offers.map((offer) => (
                <TableRow key={offer.id}>
                  <TableCell>
                    <div className="font-medium">
                      {offer.student?.full_name ?? "—"}
                    </div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {offer.student?.roll_no ?? "—"} • {offer.student?.course_name}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{offer.role_offered}</span>
                      {offer.is_ppo && (
                        <Badge
                          variant="outline"
                          className="border-primary/30 bg-primary/10 text-primary text-[10px] h-4 px-1.5"
                        >
                          PPO
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {offer.job?.company?.name ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {offer.stipend
                      ? `₹ ${offer.stipend.toLocaleString("en-IN")}`
                      : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {formatDate(offer.offered_on)}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {formatDate(offer.joining_date)}
                  </TableCell>
                  <TableCell className="text-right">
                    <StatusBadge status={offer.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
