import type { Metadata, Viewport } from "next";
import { config, hero, heroSrcSet } from "@/config";
import { display, serif } from "./fonts";
import { InlineScript } from "@/components/InlineScript";
import { INTRO_SCRIPT } from "@/lib/introScript";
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
    images: [{ url: `${hero.desktop.path}-${hero.desktop.widths[0]}.webp`, width: hero.desktop.widths[0], height: Math.round((hero.desktop.widths[0] * hero.desktop.height) / hero.desktop.width) }],
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  // the page opens on the dark hero
  themeColor: hero.background,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Before first paint: `js-motion` (motion allowed) and `intro-seen` (loader already played this session)
 * so CSS can choose the right first frame without a flash.
 */
const BOOT = `(function(){var d=document.documentElement;try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches)d.classList.add("js-motion");if(sessionStorage.getItem("mtm-intro"))d.classList.add("intro-seen")}catch(e){}})()`;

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
    <html
      lang="en"
      className={`${display.variable} ${serif.variable} is-loading`}
      style={{ ["--bone" as string]: config.colors.bone, ["--hero-bg" as string]: hero.background }}
      suppressHydrationWarning
    >
      <head>
        <InlineScript html={BOOT} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: LD }} />
        {/* the hero still is the first thing on screen: fetch the right crop early */}
        <link rel="preload" as="image" type="image/avif" imageSrcSet={heroSrcSet(hero.desktop, "avif")} imageSizes="100vw" media="(min-aspect-ratio: 4/5)" fetchPriority="high" />
        <link rel="preload" as="image" type="image/avif" imageSrcSet={heroSrcSet(hero.mobile, "avif")} imageSizes="100vw" media="(max-aspect-ratio: 4/5)" fetchPriority="high" />
        <noscript>
          <style>{`.loader{display:none}html.is-loading{overflow:auto}.hero{height:auto}.hero__sticky{position:relative;height:100svh}.hero__veil{display:none}.hero__panel{position:relative;visibility:visible;min-height:80vh}.hero__iris,.hero__vignette,.hero__skip{display:none}.hero .hero__line-in,.hero .hero__fade-in,.hero .hero__skip-in{transform:none;opacity:1;visibility:visible}`}</style>
        </noscript>
      </head>
      <body id="top">
        {children}
        {/* after the markup, so the loader and the hero still exist; runs before hydration */}
        <InlineScript html={INTRO_SCRIPT} />
      </body>
    </html>
  );
}
