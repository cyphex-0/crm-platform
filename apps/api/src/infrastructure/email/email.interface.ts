export interface SendEmailInput {
  to: string;
  fromName: string;
  fromAddress: string;
  replyTo?: string;
  subject: string;
  html: string;
  text?: string;
  headers?: Record<string, string>;
}

export interface SendEmailResult {
  providerMessageId: string;
}

export interface EmailProviderAdapter {
  send(input: SendEmailInput): Promise<SendEmailResult>;
}

/**
 * Redacts known secret strings from provider error messages before logging or returning.
 */
export function sanitizeEmailErrorText(
  raw: string,
  secrets: ReadonlyArray<string | undefined>,
  maxLength = 300,
): string {
  let output = raw;
  for (const secret of secrets) {
    if (secret && secret.length > 0) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output.trim().slice(0, maxLength);
}
