import type { Metadata, Viewport } from "next";
import { config, hero } from "@/config";
import { display, serif } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${config.domain}`),
  title: `${config.brandName} — Photo & Video Studio · ${config.serviceArea}`,
  description: config.metaDescription,
  openGraph: {
    title: config.brandName,
    description: config.metaDescription,
    url: `https://${config.domain}`,
    siteName: config.brandName,
    images: [{ url: hero.end.desktop, width: hero.desktop.width, height: hero.desktop.height }],
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: hero.background,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${serif.variable} is-loading`}
      style={{ ["--bone" as string]: hero.background }}
      suppressHydrationWarning
    >
      <head>
        <link rel="preload" as="image" href={`${hero.desktop.path}/0000.${hero.desktop.ext}`} media="(min-aspect-ratio: 4/5)" />
        <link rel="preload" as="image" href={`${hero.mobile.path}/0000.${hero.mobile.ext}`} media="(max-aspect-ratio: 4/5)" />
        <noscript>
          <style>{`.loader{display:none}html.is-loading{overflow:auto}.header{visibility:visible}.hero{height:auto}.hero__sticky{position:relative}.hero__panel{position:relative;visibility:visible;min-height:80vh}.hero__canvas,.hero__iris,.hero__hint{display:none}`}</style>
        </noscript>
      </head>
      <body id="top">{children}</body>
    </html>
  );
}
