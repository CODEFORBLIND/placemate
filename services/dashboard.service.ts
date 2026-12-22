import { getSupabaseAdmin } from "@/lib/supabase-admin";
import * as offerRepo from "@/repositories/offer.repository";

export type DashboardStats = {
  totalStudents: number;
  approvedStudents: number;
  pendingApprovals: number;
  activeJobs: number;
  totalCompanies: number;
  totalApplications: number;
  studentsPlaced: number;
  pendingOffers: number;
};

/** Aggregates live KPI counts for the Placement Cell dashboard in parallel. */
export async function getPcStats(): Promise<DashboardStats> {
  const db = getSupabaseAdmin();

  const [
    totalStudentsRes,
    approvedStudentsRes,
    pendingApprovalsRes,
    activeJobsRes,
    totalCompaniesRes,
    totalApplicationsRes,
    pendingOffersRes,
    placedIds,
  ] = await Promise.all([
    db.from("students").select("id", { count: "exact", head: true }),
    db
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("profile_status", "APPROVED"),
    db
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("profile_status", "PENDING_APPROVAL"),
    db
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    db.from("companies").select("id", { count: "exact", head: true }),
    db.from("applications").select("id", { count: "exact", head: true }),
    db
      .from("offers")
      .select("id", { count: "exact", head: true })
      .eq("status", "PENDING"),
    offerRepo.findPlacedStudentIds(),
  ]);

  return {
    totalStudents: totalStudentsRes.count ?? 0,
    approvedStudents: approvedStudentsRes.count ?? 0,
    pendingApprovals: pendingApprovalsRes.count ?? 0,
    activeJobs: activeJobsRes.count ?? 0,
    totalCompanies: totalCompaniesRes.count ?? 0,
    totalApplications: totalApplicationsRes.count ?? 0,
    studentsPlaced: placedIds.size,
    pendingOffers: pendingOffersRes.count ?? 0,
  };
}
