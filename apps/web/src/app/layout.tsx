import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { AppProviders } from "../providers/app-providers";
import "./globals.css";

const plusJakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  weight: "600 700",
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BizPilot — Multi-Tenant B2B CRM",
  description: "Multi-tenant B2B CRM & Sales Pipeline Management Platform",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
