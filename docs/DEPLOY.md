# Your own server (optional, free)

[Deutsch](DEPLOY.de.md)

Purrhythm works without a server. Set one up only if you want automatic push reminders, sync between devices, or partner mode.

You need a free [Supabase](https://supabase.com) account (database and login) and a free [Vercel](https://vercel.com) account (hosting). Want help? Let your AI guide you with [AI-SETUP.md](../AI-SETUP.md).

> Your server stores health data, and keeping it safe is your job. Never share the keys marked **secret**, and never put them in the repository.

| You want | Do steps |
|---|---|
| Sync | 1 and 2 |
| Automatic push reminders | 1 to 3 |
| Partner mode | 1 and 2, then 4 (with push: also the keys from step 3) |

## 1. Create the database (Supabase)

1. Create a **new, empty** project.
2. Open **SQL Editor**, paste all of [`supabase/schema.sql`](../supabase/schema.sql) and click **Run**. Do this only once.
3. Open **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**. Only you should have an account.
4. Open **Authentication → Users → Add user → Create new user**. Enter your email and a password, and keep **Auto Confirm User** on. This is your login for the app.
5. Copy three values for step 2. **Connect** at the top shows the project URL, **Settings → API Keys** has both keys.

| Variable | Value from Supabase |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL, `https://….supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key, `sb_publishable_…` |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key, `sb_secret_…` (**secret**, full access to the database) |

The older `anon` and `service_role` keys also work, but Supabase is retiring them in early 2027.

## 2. Put the app online (Vercel)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fschulzjulian20-lab%2Fpurrhythm&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY&envDescription=Three%20values%20from%20your%20Supabase%20project&envLink=https%3A%2F%2Fgithub.com%2Fschulzjulian20-lab%2Fpurrhythm%2Fblob%2Fmain%2Fdocs%2FDEPLOY.md)

1. Click the button, sign in, paste the three values and click **Deploy**.
2. Open your new `https://….vercel.app` address on your phone and [add it to your home screen](../README.md#start-now).
3. Open the app from the new icon and sign in with the account from step 1.

**Already have a copy on Vercel?** Save a backup in the app first. Then add the three values under **Settings → Environment Variables**, redeploy, sign in and restore the backup.

**Changed a variable later?** It only takes effect after a new deployment: **Deployments → ⋯ → Redeploy**.

## 3. Turn on push reminders

**Create the keys.** On a computer with [Node.js](https://nodejs.org), run `npx web-push generate-vapid-keys`. Add four variables in Vercel, then redeploy:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | The public key |
| `VAPID_PRIVATE_KEY` | The private key (**secret**) |
| `VAPID_SUBJECT` | `mailto:` followed by your email address |
| `CRON_SECRET` | A long random password without quotes or spaces (**secret**) |

**Start the timer.** The app has to check every 5 minutes whether a reminder is due. Supabase does this for free. Replace both placeholders and run this once in the **SQL Editor**:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule('cycle-reminders', '*/5 * * * *', $$
  select net.http_get(
    url := 'https://YOUR-ADDRESS.vercel.app/api/cron/reminders',
    headers := jsonb_build_object('Authorization', 'Bearer YOUR-CRON-SECRET'),
    timeout_milliseconds := 20000
  );
$$);
```

**Allow notifications.** On each phone, open the app from the home screen, go to **Settings → Reminders & push**, tap **Turn on** and then **Send test notification**.

**Check the timer** after 5 minutes. This should show `200`:

```sql
select status_code, content from net._http_response order by created desc limit 1;
```

`401` means that `CRON_SECRET` differs between Vercel and the command, or that you have not redeployed yet. To correct the command, run it again. It replaces the old one.

## 4. Turn on partner mode

Your partner gets their own small page at `/partner`. They can send you short notes, and when you log **Sad** on Today, the app offers to let them know. **They never see cycle data, symptoms or entries.**

1. Add three variables in Vercel, then redeploy:

   | Variable | Value |
   |---|---|
   | `NEXT_PUBLIC_PARTNER_ENABLED` | `1` |
   | `PARTNER_SECRET` | A shared secret word with at least 8 characters (**secret**) |
   | `PARTNER_RECIPIENT_USER_ID` | The **User UID** of the account that gets the notes, from **Authentication → Users** in Supabase |

2. Your partner opens `https://YOUR-ADDRESS.vercel.app/partner` on their phone, adds it to the home screen, opens it from the new icon and enters the secret word.
3. For notifications, they tap **Turn on push** there. This needs the three VAPID variables from step 3, but not the timer.

**Also by Telegram (optional):** create a bot with `@BotFather`, then set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. Your partner then gets the "let them know" message there too.

## If something does not work

| Problem | Solution |
|---|---|
| No sign-in screen | A `NEXT_PUBLIC_SUPABASE_…` value is missing, or you have not redeployed yet |
| `permission denied for table …` | The current [`supabase/schema.sql`](../supabase/schema.sql) did not run completely. Use a new, empty project |
| Nothing syncs after a long break | Supabase pauses free projects after about a week without activity. Resume yours in the dashboard |

All variables at a glance: [`.env.example`](../.env.example).
