import type { Metadata, Viewport } from "next";
import { Unbounded, Manrope, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Tour from "@/components/Tour";
import Cursor from "@/components/Cursor";
import { LangProvider } from "@/lib/i18n/react";
import { SITE_URL } from "@/lib/site";

const unbounded = Unbounded({ subsets: ["latin"], weight: ["300", "500"], variable: "--font-title", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-text", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Who actually ran their research on AWS ?",
  description:
    "For 2016 to 2026, which research papers actually used AWS, with every number traced to a sentence, a link and the date it was read.",
  openGraph: { type: "website", siteName: "Research Cloud Footprint", images: [{ url: "/api/og?screen=home", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", images: ["/api/og?screen=home"] },
};

export const viewport: Viewport = { themeColor: "#000000", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${unbounded.variable} ${manrope.variable} ${mono.variable}`}>
      <body>
        <LangProvider>
          {children}
          <Tour />
          <Cursor />
        </LangProvider>
      </body>
    </html>
  );
}
