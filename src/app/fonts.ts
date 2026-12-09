import localFont from "next/font/local";

/** Anybody (variable width) for headlines, Instrument Sans for everything else. Both self-hosted. */
export const display = localFont({
  src: "../../node_modules/@fontsource-variable/anybody/files/anybody-latin-wdth-normal.woff2",
  variable: "--font-display",
  weight: "100 900",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
  fallback: ["Arial", "sans-serif"],
});

export const text = localFont({
  src: "../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2",
  variable: "--font-text",
  weight: "400 700",
  display: "swap",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});
