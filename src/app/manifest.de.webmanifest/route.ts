import { appManifest } from "@/lib/manifest";

export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(appManifest("de")), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
