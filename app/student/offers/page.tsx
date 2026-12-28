"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { IconAward, IconCancel, IconCheck } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/feedback";
import { FormAlert } from "@/components/ui/form-feedback";
import { StatusBadge, formatDate } from "@/components/status-badges";
import { apiData, apiRequest, ApiError } from "@/lib/client-api";

type StudentOffer = {
  id: number;
  role_offered: string;
  stipend: number | null;
  is_ppo: boolean;
  internship_duration: number | null;
  joining_date: string | null;
  offered_on: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  job: {
    id: number;
    title: string;
    ctc: string | null;
    company: { id: number; name: string } | null;
  } | null;
};

export default function StudentOffersPage() {
  const [offers, setOffers] = useState<StudentOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingDecision, setPendingDecision] = useState<{
    offer: StudentOffer;
    decision: "ACCEPTED" | "REJECTED";
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchOffers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiData<StudentOffer[]>("/api/offers?limit=50");
      setOffers(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load your offers.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOffers();
  }, [fetchOffers]);

  const handleConfirmRespond = async () => {
    if (!pendingDecision) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/offers/${pendingDecision.offer.id}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision: pendingDecision.decision }),
      });
      setNotice(
        pendingDecision.decision === "ACCEPTED"
          ? `Offer from ${pendingDecision.offer.job?.company?.name ?? "partner"} accepted. Congratulations on your placement.`
          : `Offer from ${pendingDecision.offer.job?.company?.name ?? "partner"} declined.`,
      );
      setPendingDecision(null);
      await fetchOffers();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not submit your response.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
          Placement offers
        </h1>
        <p className="mt-1 text-[14px] text-muted-foreground">
          Review official offer terms issued by the Placement Cell and record
          your decision.
        </p>
      </div>

      {error && <FormAlert type="error" message={error} />}
      {notice && <FormAlert type="success" message={notice} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : offers.length === 0 ? (
        <div className="dossier-surface flex flex-col items-center justify-center py-16 text-center px-5 space-y-2.5">
          <IconAward className="h-7 w-7 text-muted-foreground" />
          <p className="text-[15.5px] font-semibold">No offers issued yet</p>
          <p className="text-[13.5px] text-muted-foreground max-w-sm">
            When the Placement Cell issues an offer after your interviews, it
            will appear here for acceptance.
          </p>
          <Link href="/student/applications" className="pt-2">
            <Button variant="outline" size="sm">
              Track my applications
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {offers.map((offer) => (
            <div
              key={offer.id}
              className="dossier-surface overflow-hidden flex flex-col justify-between"
            >
              <div className="p-6 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-[13px] font-semibold text-primary">
                      {offer.job?.company?.name ?? "Campus Partner"}
                    </div>
                    <h2 className="text-[20px] font-semibold tracking-tight text-foreground">
                      {offer.role_offered}
                    </h2>
                  </div>
                  <StatusBadge
                    status={offer.status}
                    labelOverride={
                      offer.status === "REJECTED" ? "Declined" : undefined
                    }
                  />
                </div>

                <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-[7px] border border-border bg-muted/35 sm:divide-y-0 sm:divide-x">
                  <div className="p-4 space-y-3">
                    <div>
                      <span className="text-[11.5px] text-muted-foreground block">
                        Monthly pay / stipend
                      </span>
                      <span className="mt-0.5 block font-mono text-[16px] font-semibold text-foreground tabular-nums">
                        {offer.stipend
                          ? `₹ ${offer.stipend.toLocaleString("en-IN")}`
                          : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11.5px] text-muted-foreground block">
                        Issued on
                      </span>
                      <span className="mt-0.5 block font-mono text-[13.5px] text-foreground tabular-nums">
                        {formatDate(offer.offered_on)}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 space-y-3">
                    <div>
                      <span className="text-[11.5px] text-muted-foreground block">
                        Expected joining
                      </span>
                      <span className="mt-0.5 block font-mono text-[15px] font-semibold text-foreground tabular-nums">
                        {formatDate(offer.joining_date)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11.5px] text-muted-foreground block">
                        Employment type
                      </span>
                      <span className="mt-0.5 inline-flex items-center gap-1.5 text-[13.5px] text-foreground">
                        {offer.internship_duration
                          ? `${offer.internship_duration} mo internship`
                          : "Full-time role"}
                        {offer.is_ppo && (
                          <Badge
                            variant="outline"
                            className="border-primary/30 bg-primary/10 text-primary text-[11px] h-5 px-2"
                          >
                            PPO
                          </Badge>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {offer.status === "PENDING" && (
                <div className="flex items-center gap-3 border-t border-border bg-muted/30 px-6 py-4">
                  <Button
                    className="flex-1"
                    onClick={() =>
                      setPendingDecision({ offer, decision: "ACCEPTED" })
                    }
                  >
                    <IconCheck className="h-4 w-4" />
                    Accept offer
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() =>
                      setPendingDecision({ offer, decision: "REJECTED" })
                    }
                  >
                    <IconCancel className="h-4 w-4" />
                    Decline
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDecision)}
        onOpenChange={(open) => {
          if (!open) setPendingDecision(null);
        }}
        title={
          pendingDecision?.decision === "ACCEPTED"
            ? "Accept placement offer?"
            : "Decline placement offer?"
        }
        description={
          pendingDecision?.decision === "ACCEPTED"
            ? `Confirm acceptance of ${pendingDecision.offer.role_offered} at ${pendingDecision.offer.job?.company?.name ?? "this company"}. Your placement status will be marked as Placed.`
            : `Confirm declining ${pendingDecision?.offer.role_offered ?? "this offer"} at ${pendingDecision?.offer.job?.company?.name ?? "this company"}. This action is final.`
        }
        confirmLabel={
          pendingDecision?.decision === "ACCEPTED"
            ? "Accept offer"
            : "Decline offer"
        }
        tone={
          pendingDecision?.decision === "REJECTED" ? "destructive" : "default"
        }
        loading={submitting}
        onConfirm={handleConfirmRespond}
      />
    </div>
  );
}
