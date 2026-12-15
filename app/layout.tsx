import type { Metadata, Viewport } from "next";
import { Fraunces, Quicksand } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import AnalyticsScripts from "@/components/AnalyticsScripts";
import { defaultOpenGraph, defaultTwitter } from "@/lib/page-metadata";
import { siteJsonLd } from "@/lib/site-jsonld";
import { SITE_ORIGIN } from "@/lib/site-routes";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const quicksand = Quicksand({
  subsets: ["latin"],
  variable: "--font-quicksand",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: "Bible Stories for Little Hearts",
  description:
    "Warm, gentle retellings of the greatest Bible stories — beautifully illustrated picture books for children ages 3 to 8.",
  icons: {
    icon: [
      {
        url: "/icons/rainbow-favicon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: "/icons/rainbow-favicon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
    ],
  },
  keywords: [
    "Christian children's books",
    "Bible stories for kids",
    "picture books ages 3-8",
    "Sunday school books",
    "faith-based children's books",
  ],
  openGraph: defaultOpenGraph,
  twitter: defaultTwitter,
  other: {
    "p:domain_verify": "00b7e44b7c949bfae0fdb2abb0184a82",
  },
};

export const viewport: Viewport = {
  themeColor: "#FAF3E0",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${fraunces.variable} ${quicksand.variable}`}>
      <body className="font-body">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd()) }}
        />
        {children}
        <AnalyticsScripts />
        <Analytics />
      </body>
    </html>
  );
}
