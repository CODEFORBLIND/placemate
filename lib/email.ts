import nodemailer, { type Transporter } from "nodemailer";

export type OtpPurpose = "VERIFY_EMAIL" | "RESET_PASSWORD";

export type EmailSendResult = {
  sent: boolean;
  mode: "smtp" | "console";
  messageId?: string;
};

let cachedTransporter: Transporter | null = null;

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim(),
  );
}

function getTransporter(): Transporter {
  if (cachedTransporter) return cachedTransporter;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE === "true" || port === 465;

  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST?.trim(),
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER?.trim(),
      pass: process.env.SMTP_PASS?.trim(),
    },
  });
  return cachedTransporter;
}

function getFromAddress(): string {
  const from = process.env.SMTP_FROM?.trim();
  if (from) return from;
  const user = process.env.SMTP_USER?.trim() || "no-reply@placemate.local";
  return `PlaceMate SPPU <${user}>`;
}

function getAppUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function wrapEmailLayout(options: {
  title: string;
  preheader: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const ctaBlock =
    options.ctaLabel && options.ctaUrl
      ? `<p style="margin:24px 0 0;">
          <a href="${escapeHtml(options.ctaUrl)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 20px;border-radius:6px;">
            ${escapeHtml(options.ctaLabel)}
          </a>
        </p>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="padding:20px 28px;border-bottom:1px solid #e2e8f0;background:#0f172a;color:#ffffff;">
              <div style="font-size:16px;font-weight:700;letter-spacing:-0.01em;">PlaceMate</div>
              <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">Placement Cell · Dept. of Computer Science, SPPU</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#0f172a;line-height:1.3;">${escapeHtml(options.title)}</h1>
              <div style="font-size:14px;line-height:1.65;color:#334155;">
                ${options.bodyHtml}
              </div>
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
              This is an automated message from PlaceMate Campus Placements. Please do not reply directly to this email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmail(options: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailSendResult> {
  if (!isSmtpConfigured()) {
    console.info(
      `\n[PlaceMate Email - Console Fallback (SMTP not configured)]\nTo: ${options.to}\nSubject: ${options.subject}\n${options.text}\n`,
    );
    return { sent: true, mode: "console" };
  }

  const transporter = getTransporter();
  const info = await transporter.sendMail({
    from: getFromAddress(),
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  return { sent: true, mode: "smtp", messageId: info.messageId };
}

export async function sendOtpEmail(options: {
  to: string;
  otp: string;
  purpose: OtpPurpose;
  expiresInMinutes: number;
}): Promise<EmailSendResult> {
  const isVerify = options.purpose === "VERIFY_EMAIL";
  const subject = isVerify
    ? `${options.otp} is your PlaceMate email verification code`
    : `${options.otp} is your PlaceMate password reset code`;

  const title = isVerify
    ? "Verify your email address"
    : "Reset your PlaceMate password";

  const intro = isVerify
    ? "Use the 6-digit verification code below to confirm your email address and activate your student account."
    : "We received a request to reset your PlaceMate password. Enter the 6-digit code below along with your new password.";

  const html = wrapEmailLayout({
    title,
    preheader: `Your verification code is ${options.otp}. Valid for ${options.expiresInMinutes} minutes.`,
    bodyHtml: `
      <p style="margin:0 0 18px;">${escapeHtml(intro)}</p>
      <div style="margin:20px 0;padding:18px 24px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;text-align:center;">
        <div style="font-size:12px;color:#64748b;margin-bottom:6px;">One-time verification code</div>
        <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#0f172a;">
          ${escapeHtml(options.otp)}
        </div>
      </div>
      <p style="margin:0;font-size:13px;color:#64748b;">
        This code expires in <strong>${options.expiresInMinutes} minutes</strong>. If you did not request this, you can safely ignore this email.
      </p>
    `,
  });

  const text = [
    title,
    "",
    intro,
    "",
    `Your 6-digit OTP: ${options.otp}`,
    `Valid for ${options.expiresInMinutes} minutes.`,
    "",
    "If you did not request this, you can safely ignore this email.",
  ].join("\n");

  return sendEmail({ to: options.to, subject, text, html });
}

const APPLICATION_STATUS_COPY: Record<
  "SHORTLISTED" | "INTERVIEWING" | "OFFERED" | "REJECTED",
  {
    badge: string;
    badgeBg: string;
    badgeColor: string;
    subjectPrefix: string;
    heading: string;
    summary: string;
    nextStep: string;
  }
> = {
  SHORTLISTED: {
    badge: "Shortlisted",
    badgeBg: "#fef3c7",
    badgeColor: "#92400e",
    subjectPrefix: "Shortlisted",
    heading: "You have been shortlisted!",
    summary:
      "Congratulations — the Placement Cell has shortlisted your application for the next evaluation stage.",
    nextStep:
      "Keep an eye on your PlaceMate dashboard and email for interview schedule updates, and use the Practice Studio to sharpen your prep.",
  },
  INTERVIEWING: {
    badge: "Interview Scheduled",
    badgeBg: "#dbeafe",
    badgeColor: "#1e40af",
    subjectPrefix: "Interview Scheduled",
    heading: "Your interview stage is now active",
    summary:
      "Your application has progressed to the interview stage. Please review the Placement Cell notes and be ready for your upcoming interview round.",
    nextStep:
      "Check your Applications page for any remarks or instructions from the Placement Cell.",
  },
  OFFERED: {
    badge: "Offer Received",
    badgeBg: "#dcfce7",
    badgeColor: "#166534",
    subjectPrefix: "Placement Offer",
    heading: "Congratulations! You have received an offer",
    summary:
      "Your application has been marked as Offered. Please sign in to PlaceMate to review your offer letter details and submit your decision.",
    nextStep:
      "Open the Offers page in your Student Portal to review compensation, joining date, and accept or decline the offer.",
  },
  REJECTED: {
    badge: "Not Selected",
    badgeBg: "#fee2e2",
    badgeColor: "#991b1b",
    subjectPrefix: "Application Update",
    heading: "Update on your placement application",
    summary:
      "Thank you for applying. Unfortunately, your application was not selected to move forward for this drive.",
    nextStep:
      "Don't be discouraged — explore other eligible drives on PlaceMate and use the Resume Studio to strengthen your match score for upcoming companies.",
  },
};

export async function sendApplicationStatusEmail(options: {
  to: string;
  studentName: string;
  companyName: string;
  jobTitle: string;
  status: "SHORTLISTED" | "INTERVIEWING" | "OFFERED" | "REJECTED";
  remark?: string | null;
}): Promise<EmailSendResult> {
  const copy = APPLICATION_STATUS_COPY[options.status];
  const appUrl = getAppUrl();
  const targetUrl =
    options.status === "OFFERED"
      ? `${appUrl}/student/offers`
      : `${appUrl}/student/applications`;

  const subject = `${copy.subjectPrefix}: ${options.jobTitle} at ${options.companyName}`;

  const remarkHtml = options.remark?.trim()
    ? `<div style="margin:16px 0;padding:12px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
         <div style="font-size:12px;font-weight:600;color:#475569;margin-bottom:4px;">Placement Cell Note</div>
         <div style="font-size:14px;color:#0f172a;">${escapeHtml(options.remark.trim())}</div>
       </div>`
    : "";

  const html = wrapEmailLayout({
    title: copy.heading,
    preheader: `${copy.badge} for ${options.jobTitle} at ${options.companyName}`,
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${escapeHtml(options.studentName)},</p>
      <p style="margin:0 0 18px;">${escapeHtml(copy.summary)}</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:8px;margin-bottom:16px;">
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;width:130px;">Company</td>
          <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:600;color:#0f172a;">${escapeHtml(options.companyName)}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">Role</td>
          <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:600;color:#0f172a;">${escapeHtml(options.jobTitle)}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;font-size:13px;color:#64748b;">Status</td>
          <td style="padding:12px 16px;">
            <span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:${copy.badgeBg};color:${copy.badgeColor};">
              ${escapeHtml(copy.badge)}
            </span>
          </td>
        </tr>
      </table>
      ${remarkHtml}
      <p style="margin:0;">${escapeHtml(copy.nextStep)}</p>
    `,
    ctaLabel:
      options.status === "OFFERED"
        ? "Review your offer"
        : "View application status",
    ctaUrl: targetUrl,
  });

  const text = [
    `Hi ${options.studentName},`,
    "",
    copy.summary,
    "",
    `Company: ${options.companyName}`,
    `Role: ${options.jobTitle}`,
    `Status: ${copy.badge}`,
    options.remark?.trim() ? `Placement Cell Note: ${options.remark.trim()}` : "",
    "",
    copy.nextStep,
    `Open portal: ${targetUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return sendEmail({ to: options.to, subject, text, html });
}

export async function sendOfferIssuedEmail(options: {
  to: string;
  studentName: string;
  companyName: string;
  roleOffered: string;
  stipend?: number | null;
  isPpo?: boolean;
  internshipDuration?: number | null;
  joiningDate?: string | null;
}): Promise<EmailSendResult> {
  const appUrl = getAppUrl();
  const targetUrl = `${appUrl}/student/offers`;
  const subject = `Offer Letter Issued: ${options.roleOffered} at ${options.companyName}`;

  const stipendText = options.stipend
    ? `₹ ${options.stipend.toLocaleString("en-IN")} / month`
    : "As per offer letter";
  const joiningText = options.joiningDate || "To be confirmed";
  const durationText = options.internshipDuration
    ? `${options.internshipDuration} month${options.internshipDuration === 1 ? "" : "s"}`
    : "—";

  const html = wrapEmailLayout({
    title: "Congratulations! Your placement offer is ready",
    preheader: `${options.companyName} has issued an offer for ${options.roleOffered}`,
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${escapeHtml(options.studentName)},</p>
      <p style="margin:0 0 18px;">
        The Placement Cell has recorded an official placement offer for you from <strong>${escapeHtml(options.companyName)}</strong>.
        Please review the details below and respond on your PlaceMate dashboard.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:8px;margin-bottom:16px;">
        <tr>
          <td style="padding:11px 16px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;width:150px;">Company</td>
          <td style="padding:11px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:600;color:#0f172a;">${escapeHtml(options.companyName)}</td>
        </tr>
        <tr>
          <td style="padding:11px 16px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">Role Offered</td>
          <td style="padding:11px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:600;color:#0f172a;">${escapeHtml(options.roleOffered)}${options.isPpo ? " (PPO Included)" : ""}</td>
        </tr>
        <tr>
          <td style="padding:11px 16px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">Monthly Pay / Stipend</td>
          <td style="padding:11px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;">${escapeHtml(stipendText)}</td>
        </tr>
        <tr>
          <td style="padding:11px 16px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">Duration</td>
          <td style="padding:11px 16px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;">${escapeHtml(durationText)}</td>
        </tr>
        <tr>
          <td style="padding:11px 16px;font-size:13px;color:#64748b;">Joining Date</td>
          <td style="padding:11px 16px;font-size:14px;color:#0f172a;">${escapeHtml(joiningText)}</td>
        </tr>
      </table>
      <p style="margin:0;">Log in to PlaceMate to accept or decline this offer.</p>
    `,
    ctaLabel: "Review & respond to offer",
    ctaUrl: targetUrl,
  });

  const text = [
    `Hi ${options.studentName},`,
    "",
    `Congratulations! You have received an offer from ${options.companyName} for ${options.roleOffered}.`,
    `Monthly Pay / Stipend: ${stipendText}`,
    `PPO Included: ${options.isPpo ? "Yes" : "No"}`,
    `Duration: ${durationText}`,
    `Joining Date: ${joiningText}`,
    "",
    `Review and respond here: ${targetUrl}`,
  ].join("\n");

  return sendEmail({ to: options.to, subject, text, html });
}

export async function sendProfileReviewEmail(options: {
  to: string;
  studentName: string;
  decision: "APPROVED" | "DRAFT";
  remark?: string | null;
}): Promise<EmailSendResult> {
  const appUrl = getAppUrl();
  const approved = options.decision === "APPROVED";
  const subject = approved
    ? "Your PlaceMate student profile has been approved"
    : "Action needed: Changes requested on your PlaceMate profile";

  const remarkHtml = options.remark?.trim()
    ? `<div style="margin:16px 0;padding:12px 16px;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;">
         <div style="font-size:12px;font-weight:600;color:#92400e;margin-bottom:4px;">Feedback from Placement Cell</div>
         <div style="font-size:14px;color:#78350f;">${escapeHtml(options.remark.trim())}</div>
       </div>`
    : "";

  const html = wrapEmailLayout({
    title: approved
      ? "Your student profile is verified!"
      : "Please update your student profile",
    preheader: approved
      ? "You can now browse and apply to campus placement drives."
      : "The Placement Cell requested changes before approving your profile.",
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${escapeHtml(options.studentName)},</p>
      <p style="margin:0 0 14px;">
        ${
          approved
            ? "Your academic profile and resume have been approved by the Placement Cell. Your Student Portal is now unlocked so you can browse eligible drives, analyze your resume, and submit applications."
            : "The Placement Cell reviewed your student profile and returned it to draft so you can make a quick correction before resubmitting."
        }
      </p>
      ${remarkHtml}
    `,
    ctaLabel: approved ? "Browse placement drives" : "Update & resubmit profile",
    ctaUrl: approved ? `${appUrl}/student` : `${appUrl}/onboarding`,
  });

  const text = [
    `Hi ${options.studentName},`,
    "",
    approved
      ? "Your student profile has been approved by the Placement Cell. You can now browse and apply to placement drives."
      : "The Placement Cell requested changes to your profile before approval.",
    options.remark?.trim() ? `Feedback: ${options.remark.trim()}` : "",
    "",
    approved ? `${appUrl}/student` : `${appUrl}/onboarding`,
  ]
    .filter(Boolean)
    .join("\n");

  return sendEmail({ to: options.to, subject, text, html });
}
