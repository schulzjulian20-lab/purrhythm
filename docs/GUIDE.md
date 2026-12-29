# How Purrhythm works

[Deutsch](GUIDE.de.md)

Everything the app can do, and where to find it. For a quick overview inside the app, open Settings → **App guide**: nine cards, each takes you straight to the right place. Today and Calendar also show a few short tips. Tap × and a tip never comes back.

> AI assistants: section [Explain the app](../AI-SETUP.md#explain-the-app) tells you how to use this page in a conversation.

## The first five minutes

1. **Welcome questions.** Do you take the pill? How long are your cycle and period usually? Then tap your last period, and 2 or 3 earlier ones if you know them, in one calendar (individual days can be tapped on or off). "I don't know" is fine at any step, and you can optionally add your name at the end. Want to look around first? Start the demo, nothing is saved there.
2. **Put it on your home screen.** On iPhone and iPad this comes first, before the welcome questions: Safari and the Home Screen app store data separately, so open the app from the new icon before you log anything. Opened the link in the Google App, Discord or another app? Add to Home Screen is missing there, so tap **Copy link for Safari** and paste the link in Safari. Just want to try it? Tap **Continue in browser anyway**. On Android and desktop, the last step shows how.
3. **Log today.** Tap the **+** button at the bottom.
4. **Save a backup** once you have a few entries: Settings → Report & backup.

## The most important things

### Log your period

Calendar → **Log period** → tap the first day. The rest fills in with your usual length. Tap single days to switch them on or off, then **Save**. Past periods work the same way.

- You can also set the flow intensity for a day via the **+** button. **Spotting** does not count as a period.
- In the days after your last logged day, Today asks whether your period is still going.
- If bleeding comes unusually early, the app asks whether it is a new period or bleeding between periods.

### Log your day

Tap **+** → pick what fits → **Save**. Everything is optional: bleeding, mood, energy, pain, symptoms, discharge, sex and drive, a daily note, and in pill mode the pill. The small calendar at the top switches to another day. You can also log your mood in one tap on Today.

### Read the ring

The ring on Today is your current cycle. **Solid means logged, dotted means estimated.** Drag along the ring to look at other days, tap the cat to return to today.

An estimate always comes with a margin, such as "±3 days". If your entries show no rhythm yet, the app says so instead of guessing. Until you have logged three complete cycles, a small card on Today shows how far along you are.

## Where to find what

| Place | What is there |
|---|---|
| **Today** | Ring, current phase, next estimate, mood, questions from the app |
| **Calendar** | All days, log a period, details for each day, legend for the symbols |
| **Plus** | Log a day |
| **Games** | Block Garden, Moon Merge, Pastel Sort, Star Path. You can hide this tab |
| **History** | Your cycles, symptoms and moods, Cycle guide, doctor's report |
| **Profile button** (top) | Opens Settings: language, reminders, appearance, backup, App guide |
| **Sun/moon button** (top) | Day or night look. Press and hold to follow the time of day again |

## Customize the app

Open Settings with the profile button at the top.

**Hide, sort, add custom symptoms:** at the bottom of the **+** screen, tap **Customize logging**. You can hide whole areas or single items, change the order and add up to eight custom symptoms. Hidden entries stay saved. The doctor's report still counts them, and leaves out intimacy and notes unless you turn them on there.

**Pill mode:** Settings → Cycle & pill → **I take the pill**. Right below that switch, choose your schedule (`21 + 7`, `24 + 4` or `28 non-stop`), whether hormone-free days are a break or placebo tablets, and the start day of your current pack. The app then shows your pack instead of ovulation and fertile days, and you can log whether you took the pill, took it late or missed it.

**Daily note:** the last area on the **+** screen is a free text field with up to 500 characters, for sleep, medication or anything else. The calendar shows the start of the note on that day. You can move or hide the area like any other.

**Accent color:** Settings → Display & appearance → **Accent color**. Choose Lavender, Sage, Rose or Slate. Each one works by day and by night. The colors for your period and for fertile days always stay the same.

**Start of the week:** Settings → Display & appearance → **Week starts on**, Monday or Sunday. It applies to every calendar in the app.

**A quieter Today:** Settings → Display & appearance → **Show mood card on Today** and **Show the cat**. Without the cat, the ring shows only your day and phase. Your mood can still be logged with **+**.

**Hide fertile days:** Settings → Display & appearance → **Show fertile days**.

**Hide the games:** Settings → Display & appearance → **Show games**. The tab and its App guide card disappear, and the **+** button moves to the right. Your scores and levels stay saved.

**Language:** at the very top of Settings.

**Day or night:** Settings → Display & appearance → **Day & night**. Automatic follows the time of day.

## Reminders

Settings → Reminders.

**Without a server:** a browser cannot remind you by itself while the app is closed. The easiest way is **Apple Reminders** or your phone's clock app.

- **Pill:** set one daily alarm for the time you usually take it.
- **Period:** add one entry a few days ahead. The calendar in the app shows the estimated days. Estimates shift, so set a new one each cycle.
- **Reminder on Today:** with the pill, Today also shows a short line after your chosen time if nothing is logged yet. This works offline, but only while you have the app open. Time and switch are under Settings → Reminders.

**Automatic push notifications, for free:** with your own copy on Vercel and Supabase, reminders for your pill, your period and PMS arrive on your lock screen by themselves. Sync and partner mode are included. One click creates the copy, [DEPLOY.md](DEPLOY.md) covers the rest, or let your AI guide you with [AI-SETUP.md](../AI-SETUP.md). A card in Settings points this out until you close it with ×.

## Look back

- **History → Cycles:** average length, range, and your past cycles as bars. Tap a cycle for details, or the (i) to see how the figures are calculated. In pill mode the tab is called **Pill pack** and shows your packs.
- **History → Body:** the day finder shows on which days a symptom came up. Below it are energy and pain, and your moods once you have logged one. Each card has its own time range, up to two years.
- **History → Intimacy:** an overview of sex and drive, if you log it. You can hide it.
- **Cycle guide:** what happens in each phase, and searchable questions and answers with sources.
- **Doctor's report:** the last twelve months on one page, to print or share. Intimacy and notes are left out unless you turn them on. The report can be in German or English, whatever language the app is in.

## Your data

- Without a server, your entries exist only in this browser on this device. Nobody else can restore them.
- **Back up:** Settings → Report & backup → Save a backup. The file is not encrypted.
- **New phone or new address:** save a backup, open the app there, restore the file.
- **Delete everything:** Settings → Report & backup → Delete all data.

## Good to know

- **Why is the estimate off?** It is an average of your last cycles. Stress, illness or travel can shift a period, and the app cannot notice that.
- **Why does a cycle not count?** Cycles under 15 or over 90 days are left out. If one is much longer than your others, the app first asks whether a period is missing.
- **Why are there no fertile days?** They are hidden if your cycles are very short, very long or vary a lot, in pill mode, and for a while after stopping the pill.
- **Not for contraception.** The app is a diary. A calendar cannot detect ovulation. Talk to a doctor about strong pain, very heavy bleeding or anything that worries you.

Push notifications, sync and partner notes only exist if you run your own server: [DEPLOY.md](DEPLOY.md).
