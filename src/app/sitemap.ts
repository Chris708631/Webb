import type { MetadataRoute } from "next";
import { config } from "@/config";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `https://${config.domain}/` }];
}
