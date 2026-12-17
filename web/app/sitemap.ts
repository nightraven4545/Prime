import type { MetadataRoute } from "next";
import { SITE } from "./format";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE }, { url: `${SITE}/build` }];
}
