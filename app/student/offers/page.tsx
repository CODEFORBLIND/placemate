"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, Award, Check, CheckCircle2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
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
  const [respondingId, setRespondingId] = useState<number | null>(null);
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

  const handleRespond = async (
    offerId: number,
    decision: "ACCEPTED" | "REJECTED",
  ) => {
    const label = decision === "ACCEPTED" ? "accept" : "decline";
    if (!window.confirm(`Are you sure you want to ${label} this offer?`)) {
      return;
    }
    setRespondingId(offerId);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/offers/${offerId}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setNotice(
        decision === "ACCEPTED"
          ? "Offer accepted. Congratulations!"
          : "Offer declined.",
      );
      await fetchOffers();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not submit your response.",
      );
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Offers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review placement offers issued by companies and submit your decision.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
        </div>
      ) : offers.length === 0 ? (
        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <Award className="h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-sm font-medium">No offers received yet</p>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
              When the Placement Cell records an offer for one of your
              applications, it will appear here for you to accept or decline.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {offers.map((offer) => (
            <Card key={offer.id} className="border-border bg-card shadow-none">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">
                      {offer.role_offered}
                    </CardTitle>
                    <CardDescription className="mt-0.5">
                      {offer.job?.company?.name ?? "Campus Partner"}
                    </CardDescription>
                  </div>
                  <StatusBadge status={offer.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-background/60 p-3.5 text-xs">
                  <div>
                    <span className="text-muted-foreground block">Stipend / Monthly</span>
                    <span className="font-mono text-sm text-foreground font-medium">
                      {offer.stipend ? `₹ ${offer.stipend.toLocaleString("en-IN")}` : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Joining Date</span>
                    <span className="font-mono text-sm text-foreground">
                      {formatDate(offer.joining_date)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Offered On</span>
                    <span className="font-mono text-foreground">
                      {formatDate(offer.offered_on)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Duration / PPO</span>
                    <span className="text-foreground inline-flex items-center gap-1.5">
                      {offer.internship_duration
                        ? `${offer.internship_duration} mo`
                        : "Full-time"}
                      {offer.is_ppo && (
                        <Badge
                          variant="outline"
                          className="border-primary/30 bg-primary/10 text-primary text-[10px] h-4 px-1.5"
                        >
                          PPO
                        </Badge>
                      )}
                    </span>
                  </div>
                </div>

                {offer.status === "PENDING" && (
                  <div className="flex items-center gap-2.5 pt-1">
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={respondingId === offer.id}
                      onClick={() => handleRespond(offer.id, "ACCEPTED")}
                    >
                      {respondingId === offer.id ? (
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="mr-1.5 h-4 w-4" />
                      )}
                      Accept offer
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={respondingId === offer.id}
                      onClick={() => handleRespond(offer.id, "REJECTED")}
                    >
                      <X className="mr-1.5 h-4 w-4" />
                      Decline
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
