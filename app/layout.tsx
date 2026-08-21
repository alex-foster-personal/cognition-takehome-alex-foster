import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { AppShell } from "@/components/shell/app-shell";
import "./globals.css";

// Self-hosted from committed woff2 files. next/font/google is deliberately not
// used: it fetches font CSS at build time, and a network-blocked container
// build fails on it.
const openSans = localFont({
  variable: "--font-open-sans",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
  src: [
    { path: "./fonts/open-sans-latin.woff2", weight: "300 800", style: "normal" },
    { path: "./fonts/open-sans-latin-ext.woff2", weight: "300 800", style: "normal" },
    { path: "./fonts/open-sans-greek.woff2", weight: "300 800", style: "normal" },
    { path: "./fonts/open-sans-cyrillic.woff2", weight: "300 800", style: "normal" },
  ],
});

const ptMono = localFont({
  variable: "--font-pt-mono",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
  src: [
    { path: "./fonts/pt-mono-latin.woff2", weight: "400", style: "normal" },
    { path: "./fonts/pt-mono-latin-ext.woff2", weight: "400", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: "Meridian KYC review queue",
  description: "Internal KYC case review and audit tooling.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${openSans.variable} ${ptMono.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
