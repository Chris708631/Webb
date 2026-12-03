"use client";
/**
 * Runs a tiny script synchronously while the HTML is parsed (before first paint).
 * Rendered as text/plain on the client so React doesn't warn about <script> tags; see
 * node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
