import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "../providers/app-providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "BizPilot — Multi-Tenant B2B CRM",
  description: "Multi-tenant B2B CRM & Sales Pipeline Management Platform",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
