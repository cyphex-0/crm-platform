import type { UserRole } from "@bizpilot/shared";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildWorkspaceInviteEmail(params: {
  organizationName: string;
  inviterName: string;
  role: UserRole;
  inviteUrl: string;
  expiresHours: number;
}): { subject: string; html: string; text: string } {
  const safeOrg = escapeHtml(params.organizationName);
  const safeInviter = escapeHtml(params.inviterName);
  const safeRole = escapeHtml(params.role);
  const safeUrl = escapeHtml(params.inviteUrl);

  const subject = `You're invited to join ${params.organizationName} on BizPilot`;
  const html = `
<!DOCTYPE html>
<html lang="en">
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; line-height: 1.5; max-width: 560px; margin: 0 auto; padding: 24px;">
    <h2 style="margin: 0 0 12px 0; font-size: 20px;">Join ${safeOrg} on BizPilot</h2>
    <p style="margin: 0 0 16px 0;">
      <strong>${safeInviter}</strong> has invited you to join the <strong>${safeOrg}</strong> workspace as a <strong>${safeRole}</strong>.
    </p>
    <p style="margin: 24px 0;">
      <a href="${safeUrl}" style="display: inline-block; background-color: #1d4ed8; color: #ffffff; text-decoration: none; font-weight: 600; padding: 10px 18px; border-radius: 6px;">
        Accept Invitation
      </a>
    </p>
    <p style="margin: 0 0 8px 0; font-size: 13px; color: #475569;">
      Or copy and paste this link into your browser:
    </p>
    <p style="margin: 0 0 16px 0; font-size: 13px; word-break: break-all; color: #1d4ed8;">
      ${safeUrl}
    </p>
    <p style="margin: 0; font-size: 12px; color: #64748b;">
      This invitation expires in ${params.expiresHours} hours. If you did not expect this email, you can safely ignore it.
    </p>
  </body>
</html>`.trim();

  const text = [
    `Join ${params.organizationName} on BizPilot`,
    "",
    `${params.inviterName} has invited you to join ${params.organizationName} as a ${params.role}.`,
    "",
    `Accept your invitation: ${params.inviteUrl}`,
    "",
    `This invitation expires in ${params.expiresHours} hours.`,
  ].join("\n");

  return { subject, html, text };
}

export function buildPasswordResetEmail(params: {
  fullName: string;
  resetUrl: string;
  expiresMinutes: number;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(params.fullName);
  const safeUrl = escapeHtml(params.resetUrl);

  const subject = "Reset your BizPilot password";
  const html = `
<!DOCTYPE html>
<html lang="en">
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; line-height: 1.5; max-width: 560px; margin: 0 auto; padding: 24px;">
    <h2 style="margin: 0 0 12px 0; font-size: 20px;">Password reset request</h2>
    <p style="margin: 0 0 16px 0;">Hi ${safeName},</p>
    <p style="margin: 0 0 16px 0;">
      We received a request to reset your BizPilot password. Click the button below to choose a new password.
    </p>
    <p style="margin: 24px 0;">
      <a href="${safeUrl}" style="display: inline-block; background-color: #1d4ed8; color: #ffffff; text-decoration: none; font-weight: 600; padding: 10px 18px; border-radius: 6px;">
        Reset Password
      </a>
    </p>
    <p style="margin: 0 0 8px 0; font-size: 13px; color: #475569;">
      Or copy and paste this link into your browser:
    </p>
    <p style="margin: 0 0 16px 0; font-size: 13px; word-break: break-all; color: #1d4ed8;">
      ${safeUrl}
    </p>
    <p style="margin: 0; font-size: 12px; color: #64748b;">
      This link expires in ${params.expiresMinutes} minutes and can only be used once.
    </p>
  </body>
</html>`.trim();

  const text = [
    `Hi ${params.fullName},`,
    "",
    "We received a request to reset your BizPilot password.",
    `Reset your password: ${params.resetUrl}`,
    "",
    `This link expires in ${params.expiresMinutes} minutes and can only be used once.`,
  ].join("\n");

  return { subject, html, text };
}
