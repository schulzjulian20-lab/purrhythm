import { NextResponse } from "next/server";
import { dictOf } from "@/lib/i18n";
import { partnerEnabled } from "@/lib/server/partner-auth";

/** Eigenes PWA-Manifest für /partner, damit „Zum Home-Bildschirm“ direkt diese Seite öffnet. */
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  if (!partnerEnabled()) return new NextResponse(null, { status: 404 });
  const lang = req.headers.get("accept-language")?.trim().toLowerCase().startsWith("de") ? "de" : "en";
  const t = dictOf(lang).partnerPage;
  return NextResponse.json(
    {
      name: t.fullName,
      short_name: t.name,
      description: t.description,
      lang,
      start_url: "/partner",
      scope: "/",
      display: "standalone",
      orientation: "portrait",
      background_color: "#15101F",
      theme_color: "#15101F",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        Vary: "Accept-Language",
      },
    },
  );
}
