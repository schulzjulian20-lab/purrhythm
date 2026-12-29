/**
 * Partner-Funktion („Zettel“ und „Bescheid geben“): standardmäßig aus.
 * Sichtbar nur mit `NEXT_PUBLIC_PARTNER_ENABLED=1`; der Server verlangt zusätzlich
 * `PARTNER_SECRET` und eine feste `PARTNER_RECIPIENT_USER_ID` (siehe server/partner-auth.ts).
 */
export const PARTNER_ENABLED = process.env.NEXT_PUBLIC_PARTNER_ENABLED === "1";
