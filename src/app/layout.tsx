import type { Metadata, Viewport } from "next";
import { config } from "@/config";
import { display, text } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${config.domain}`),
  title: `${config.brandName}: photo and video studio in ${config.serviceArea}`,
  description: config.metaDescription,
  openGraph: {
    title: config.brandName,
    description: config.metaDescription,
    url: `https://${config.domain}`,
    siteName: config.brandName,
    images: [{ url: "/og.png", width: 1200, height: 630 }],
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0b2418",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Local business details for search engines, read from config. */
const LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: config.brandName,
  url: `https://${config.domain}`,
  telephone: config.phone,
  areaServed: ["Greensboro, NC", "Durham, NC"],
  sameAs: [config.instagram],
}).replace(/</g, "\\u003c");

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: LD }} />
      </head>
      <body id="top">{children}</body>
    </html>
  );
}
