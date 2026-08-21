import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { AppShell } from "@/components/shell/app-shell";
import "./globals.css";

// Self-hosted from committed woff2 files. next/font/google is deliberately not
// used: it fetches font CSS at build time, and a network-blocked container
// build fails on it.
//
// One localFont() call per subset, each carrying its own `unicode-range`.
// next/font/local applies `declarations` to every @font-face it emits, so four
// subsets in a single call would share one family, one weight and one style
// with no range - overlapping faces the browser resolves by declaration order
// rather than by script. Separate families chained in --font-sans below keep
// Greek and Cyrillic applicant names on the right file.
// The ranges below are repeated verbatim rather than hoisted into constants:
// the font loader rejects anything that is not an explicitly written literal.

const openSansLatin = localFont({
  variable: "--font-open-sans-latin",
  display: "swap",
  src: [{ path: "./fonts/open-sans-latin.woff2", weight: "300 800", style: "normal" }],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
    },
  ],
});

const openSansLatinExt = localFont({
  variable: "--font-open-sans-latin-ext",
  display: "swap",
  adjustFontFallback: false,
  src: [{ path: "./fonts/open-sans-latin-ext.woff2", weight: "300 800", style: "normal" }],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
    },
  ],
});

const openSansGreek = localFont({
  variable: "--font-open-sans-greek",
  display: "swap",
  adjustFontFallback: false,
  src: [{ path: "./fonts/open-sans-greek.woff2", weight: "300 800", style: "normal" }],
  declarations: [
    {
      prop: "unicode-range",
      value: "U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF",
    },
  ],
});

const openSansCyrillic = localFont({
  variable: "--font-open-sans-cyrillic",
  display: "swap",
  adjustFontFallback: false,
  src: [{ path: "./fonts/open-sans-cyrillic.woff2", weight: "300 800", style: "normal" }],
  declarations: [
    { prop: "unicode-range", value: "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116" },
  ],
});

const ptMonoLatin = localFont({
  variable: "--font-pt-mono-latin",
  display: "swap",
  src: [{ path: "./fonts/pt-mono-latin.woff2", weight: "400", style: "normal" }],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
    },
  ],
});

const ptMonoLatinExt = localFont({
  variable: "--font-pt-mono-latin-ext",
  display: "swap",
  adjustFontFallback: false,
  src: [{ path: "./fonts/pt-mono-latin-ext.woff2", weight: "400", style: "normal" }],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
    },
  ],
});

const fontVariables = [
  openSansLatin.variable,
  openSansLatinExt.variable,
  openSansGreek.variable,
  openSansCyrillic.variable,
  ptMonoLatin.variable,
  ptMonoLatinExt.variable,
].join(" ");

export const metadata: Metadata = {
  title: "Meridian KYC review queue",
  description: "Internal KYC case review and audit tooling.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
