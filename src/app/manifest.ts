import type { MetadataRoute } from "next";
import { appManifest } from "@/lib/manifest";

export const dynamic = "force-static";

/** Vorgabe ist Englisch; die deutsche Fassung liegt unter `/manifest.de.webmanifest`. */
export default function manifest(): MetadataRoute.Manifest {
  return appManifest("en");
}
