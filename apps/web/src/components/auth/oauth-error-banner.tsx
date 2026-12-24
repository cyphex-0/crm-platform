"use client";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  disabled: "Google sign-in is not enabled for this workspace environment.",
  cancelled: "Google sign-in was cancelled. You can try again or use your email and password.",
  invalid_state: "Your Google sign-in session expired or failed verification. Please try again.",
  unverified_email: "Your Google email address must be verified before signing in to BizPilot.",
  deactivated: "Your account has been deactivated. Contact your workspace Admin for access.",
  org_suspended: "Your organization workspace is currently suspended.",
  invite_required: "Your invitation has not been accepted yet. Open your invite link to join.",
  invite_invalid: "This invitation link is invalid, revoked, or expired. Request a fresh invite.",
  invite_email_mismatch:
    "Please sign in with the Google account matching your invited email address, or set a password below.",
  google_mismatch: "This email is already linked to a different Google account.",
  account_exists: "An account with this email already exists. Please sign in instead.",
  failed: "Unable to complete Google sign-in right now. Please try again.",
};

export function OAuthErrorBanner({ errorCode }: { errorCode: string | null }) {
  if (!errorCode) {
    return null;
  }
  const message = OAUTH_ERROR_MESSAGES[errorCode] ?? OAUTH_ERROR_MESSAGES["failed"]!;

  return (
    <div
      role="alert"
      aria-live="polite"
      className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {message}
    </div>
  );
}
