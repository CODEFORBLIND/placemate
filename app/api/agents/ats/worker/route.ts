import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { atsJobService } from "@/services";
import { getNumber, handleError } from "@/lib/api-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Optional queue worker for cron / bulk runs (e.g. a PC member re-analyzing a whole batch).
 * Students' own analyses progress without it; this adds recovery for jobs nobody is polling.
 * Auth: `Authorization: Bearer $CRON_SECRET` (Vercel Cron sends this automatically).
 */
async function handle(request: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret) return NextResponse.json({ error: "Worker is not configured" }, { status: 503 });

    const given = Buffer.from(request.headers.get("authorization") ?? "");
    const expected = Buffer.from(`Bearer ${secret}`);
    if (given.length !== expected.length || !timingSafeEqual(given, expected))
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const limit = Math.min(getNumber(request, "limit") ?? 3, 10);
    const result = await atsJobService.processDue(limit);
    return NextResponse.json({ data: result });
  } catch (error) {
    return handleError(error);
  }
}

export const GET = handle;
export const POST = handle;
