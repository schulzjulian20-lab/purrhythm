import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { ACCENT_BG, DEFAULT_ACCENT } from "@/lib/accent";
import { hasPartnerSession, partnerEnabled } from "@/lib/server/partner-auth";
import { PartnerShell } from "./partner-shell";
import { APP_NAME } from "@/lib/brand";
import { dictOf } from "@/lib/i18n";
import "./partner.css";

/** Vor dem ersten Skript kennt der Server nur die Browsersprache; sonst Englisch. */
export async function generateMetadata(): Promise<Metadata> {
  const accept = (await headers()).get("accept-language");
  const t = dictOf(accept?.trim().toLowerCase().startsWith("de") ? "de" : "en").partnerPage;
  return {
    title: t.name,
    manifest: "/partner/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      title: `${APP_NAME} ${t.name}`,
      statusBarStyle: "black-translucent",
    },
    robots: { index: false, follow: false },
  };
}

const NIGHT = ACCENT_BG[DEFAULT_ACCENT].night;

export const viewport: Viewport = { themeColor: NIGHT, colorScheme: "dark" };

/** Diese Seite bleibt in der Nacht-Welt: `black-translucent` zeigt die Uhr am iPhone immer weiß, auf hellem Grund wäre sie weg. */
const NIGHT_SCRIPT = `(function(a){var r=document.documentElement;r.setAttribute("data-theme","night");r.setAttribute("data-accent",a[0]);r.style.backgroundColor=a[1];r.style.colorScheme="dark"})(${JSON.stringify([DEFAULT_ACCENT, NIGHT])});`;

export const dynamic = "force-dynamic";

export default async function PartnerPage() {
  if (!partnerEnabled()) notFound();
  const jar = await cookies();
  const header = jar.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: NIGHT_SCRIPT }} />
      <PartnerShell authed={hasPartnerSession(header)} />
    </>
  );
}
