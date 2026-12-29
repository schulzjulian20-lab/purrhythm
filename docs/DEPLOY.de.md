# Dein eigener Server (freiwillig, kostenlos)

[English](DEPLOY.md)

Purrhythm läuft ohne Server. Einrichten musst du ihn nur, wenn du automatische Push-Erinnerungen, Abgleich zwischen Geräten oder den Partner-Modus möchtest.

Du brauchst ein kostenloses Konto bei [Supabase](https://supabase.com) (Datenbank und Anmeldung) und eins bei [Vercel](https://vercel.com) (Hosting). Lieber mit Begleitung? Deine KI führt dich mit [AI-SETUP.md](../AI-SETUP.md) durch.

> Dein Server speichert Gesundheitsdaten, und für deren Schutz bist du verantwortlich. Gib Schlüssel mit dem Vermerk **geheim** nie weiter und lege sie nie im Repository ab.

| Du möchtest | Schritte |
|---|---|
| Abgleich | 1 und 2 |
| Automatische Push-Erinnerungen | 1 bis 3 |
| Partner-Modus | 1 und 2, dann 4 (mit Push: auch die Schlüssel aus Schritt 3) |

## 1. Datenbank anlegen (Supabase)

1. Lege ein **neues, leeres** Projekt an.
2. Öffne **SQL Editor**, füge den ganzen Inhalt von [`supabase/schema.sql`](../supabase/schema.sql) ein und klicke auf **Run**. Das machst du nur einmal.
3. Öffne **Authentication → Sign In / Providers** und schalte **Allow new users to sign up** aus. Nur du sollst ein Konto haben.
4. Öffne **Authentication → Users → Add user → Create new user**. Gib deine E-Mail-Adresse und ein Passwort ein und lass **Auto Confirm User** an. Damit meldest du dich in der App an.
5. Kopiere drei Werte für Schritt 2. **Connect** ganz oben zeigt die Projekt-URL, unter **Settings → API Keys** stehen beide Schlüssel.

| Variable | Wert aus Supabase |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Projekt-URL, `https://….supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable Key, `sb_publishable_…` |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret Key, `sb_secret_…` (**geheim**, voller Zugriff auf die Datenbank) |

Die älteren Schlüssel `anon` und `service_role` gehen auch, Supabase schafft sie aber Anfang 2027 ab.

## 2. App online stellen (Vercel)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fschulzjulian20-lab%2Fpurrhythm&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY&envDescription=Drei%20Werte%20aus%20deinem%20Supabase-Projekt&envLink=https%3A%2F%2Fgithub.com%2Fschulzjulian20-lab%2Fpurrhythm%2Fblob%2Fmain%2Fdocs%2FDEPLOY.de.md)

1. Klicke auf den Knopf, melde dich an, füge die drei Werte ein und klicke auf **Deploy**.
2. Öffne deine neue Adresse `https://….vercel.app` am Handy und [lege sie auf den Home-Bildschirm](README.de.md#sofort-loslegen).
3. Öffne die App über das neue Symbol und melde dich mit dem Konto aus Schritt 1 an.

**Du hast schon eine Kopie auf Vercel?** Speichere zuerst eine Sicherung in der App. Trage dann die drei Werte unter **Settings → Environment Variables** ein, stelle die App neu bereit, melde dich an und spiele die Sicherung ein.

**Später eine Variable geändert?** Das wirkt erst nach einer neuen Bereitstellung: **Deployments → ⋯ → Redeploy**.

## 3. Push-Erinnerungen einschalten

**Schlüssel erzeugen.** Führe an einem Computer mit [Node.js](https://nodejs.org) `npx web-push generate-vapid-keys` aus. Trage vier Variablen in Vercel ein und stelle die App neu bereit:

| Variable | Wert |
|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Der öffentliche Schlüssel (Public Key) |
| `VAPID_PRIVATE_KEY` | Der private Schlüssel (Private Key, **geheim**) |
| `VAPID_SUBJECT` | `mailto:` und direkt dahinter deine E-Mail-Adresse |
| `CRON_SECRET` | Ein langes Zufallspasswort ohne Anführungszeichen und Leerzeichen (**geheim**) |

**Zeitgeber starten.** Die App muss alle 5 Minuten nachsehen, ob eine Erinnerung fällig ist. Das übernimmt Supabase kostenlos. Ersetze beide Platzhalter und führe das einmal im **SQL Editor** aus:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule('cycle-reminders', '*/5 * * * *', $$
  select net.http_get(
    url := 'https://DEINE-ADRESSE.vercel.app/api/cron/reminders',
    headers := jsonb_build_object('Authorization', 'Bearer DEIN-CRON-SECRET'),
    timeout_milliseconds := 20000
  );
$$);
```

**Benachrichtigungen erlauben.** Öffne die App auf jedem Handy über den Home-Bildschirm, gehe zu **Einstellungen → Erinnerungen & Push**, tippe auf **Aktivieren** und dann auf **Test-Benachrichtigung senden**.

**Zeitgeber prüfen**, nach 5 Minuten. Hier sollte `200` stehen:

```sql
select status_code, content from net._http_response order by created desc limit 1;
```

`401` heißt: `CRON_SECRET` ist in Vercel und im Befehl verschieden, oder die App wurde noch nicht neu bereitgestellt. Zum Korrigieren führst du den Befehl einfach noch einmal aus. Er ersetzt den alten.

## 4. Partner-Modus einschalten

Dein Partner oder deine Partnerin bekommt eine eigene kleine Seite unter `/partner`. Darüber kommen kurze Zettel zu dir, und wenn du auf „Heute“ **Traurig** antippst, bietet die App an, Bescheid zu geben. **Zyklusdaten, Symptome und Einträge sind dort nie zu sehen.**

1. Trage drei Variablen in Vercel ein und stelle die App neu bereit:

   | Variable | Wert |
   |---|---|
   | `NEXT_PUBLIC_PARTNER_ENABLED` | `1` |
   | `PARTNER_SECRET` | Ein gemeinsames Geheimwort mit mindestens 8 Zeichen (**geheim**) |
   | `PARTNER_RECIPIENT_USER_ID` | Die **User UID** des Kontos, das die Zettel bekommt, aus **Authentication → Users** in Supabase |

2. Die Partner-Person öffnet `https://DEINE-ADRESSE.vercel.app/partner` am Handy, legt die Seite auf den Home-Bildschirm, öffnet sie über das neue Symbol und gibt das Geheimwort ein.
3. Für Benachrichtigungen tippt sie dort auf **Push aktivieren**. Das braucht die drei VAPID-Variablen aus Schritt 3, aber nicht den Zeitgeber.

**Zusätzlich per Telegram (freiwillig):** Lege bei `@BotFather` einen Bot an und setze `TELEGRAM_BOT_TOKEN` und `TELEGRAM_CHAT_ID`. Das „Bescheid geben“ kommt dann auch dort an.

## Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Keine Anmeldeseite | Ein Wert mit `NEXT_PUBLIC_SUPABASE_…` fehlt, oder die App wurde noch nicht neu bereitgestellt |
| `permission denied for table …` | Die aktuelle [`supabase/schema.sql`](../supabase/schema.sql) ist nicht vollständig durchgelaufen. Nimm ein neues, leeres Projekt |
| Nach langer Pause gleicht nichts mehr ab | Supabase pausiert kostenlose Projekte nach etwa einer Woche ohne Aktivität. Setze deins im Dashboard fort |

Alle Variablen auf einen Blick: [`.env.example`](../.env.example).
