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
