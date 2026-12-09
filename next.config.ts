import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // plain static files in out/, so any host can serve them (cache rules live in public/_headers)
  output: "export",
};

export default nextConfig;
