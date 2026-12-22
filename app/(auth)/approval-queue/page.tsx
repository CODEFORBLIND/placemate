import { redirect } from "next/navigation";

export default function LegacyApprovalQueueRedirect() {
  redirect("/pc/approvals");
}
