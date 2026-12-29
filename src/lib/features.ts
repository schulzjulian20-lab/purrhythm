import { isSupabaseConfigured } from "./supabase/client";

/**
 * Push-Erinnerungen verschickt der Server. Ohne Supabase und VAPID-Schlüssel gibt es keinen,
 * dann erinnert der eigene Kalender: components/reminder-card.tsx.
 */
export const REMINDERS_AVAILABLE = isSupabaseConfigured && Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
