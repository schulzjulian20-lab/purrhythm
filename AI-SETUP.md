# Guide for AI assistants

You are helping someone set up Purrhythm, a private cycle diary that runs in the browser. Assume they are not a developer. Do every step you can yourself, explain in plain words, and answer in their language.

- They want to **use or install** it: start at step 1.
- They already have it and want to **understand** it: go to [Explain the app](#explain-the-app).
- They only want to **look at it first**: send them to the demo, `https://schulzjulian20-lab.github.io/purrhythm/?demo=cycle`. It uses sample data and saves nothing. When they are ready, they can tap **Use for real** at the top to switch to their own empty diary.
- They want to **change the code**: read [AGENTS.md](AGENTS.md).

Repository: `https://github.com/schulzjulian20-lab/purrhythm`

## 1. Pick the path together

Check first what you already know and which tools you have (terminal, `git`, `gh`, Node.js, a browser). Then ask only what is still open, at most these two questions:

1. Do you want to start right away, or do you want your own web address?
2. Do you need automatic push reminders, sync between devices or partner mode? They are free, but need your own server and more setup. Without one, a daily alarm in Apple Reminders or the phone's clock app covers reminders.

| They want | Path |
|---|---|
| Start right away, no account (**default**) | [Direct](#direct-use-the-hosted-app) |
| Their own address, no server | [A: Vercel](#path-a-your-own-copy-on-vercel), or [B: GitHub Pages or another host](#path-b-github-pages-or-another-static-host) |
| Only this computer | [C: local](#path-c-only-this-computer) |
| Push, sync or partner mode | [D: Vercel and Supabase](#path-d-push-sync-and-partner-mode) |

If they are unsure, recommend **Direct**. They can switch any time: save a backup in Settings, open the new address, restore it there.

## 2. Rules

- Ask before you create an account, publish something, change a paid plan or install software. Say in one sentence what will happen.
- A GitHub fork of this repository is public. It contains only the code, never diary entries. Tell them before you fork.
- The person signs in themselves. Never ask for a password or key in the chat, and never print or commit secrets.
- Never ask for cycle data and never enter any for them.
- Do not change the calculation or the medical texts during setup.
- The app is a diary, not a medical device. Never suggest it for contraception or family planning.
- Report a step as done only after you have checked it. If something fails, show the actual error.

## Direct: use the hosted app

Address: `https://schulzjulian20-lab.github.io/purrhythm/`

There is nothing to set up. Explain in one sentence why it is private: the page only delivers the app, and every entry stays in the browser on their phone. It works offline after the first visit.

Continue with [Check and hand over](#check-and-hand-over).

## Path A: your own copy on Vercel

Free, no credit card, no terminal, works on a phone.

1. Open `https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fschulzjulian20-lab%2Fpurrhythm`
2. They sign in to Vercel, for example with GitHub, and name the new repository, such as `purrhythm`.
3. Click **Deploy**. No environment variables are needed.
4. After about a minute, Vercel shows the new `https://….vercel.app` address.

Push, sync and partner mode can be added to this copy later with path D. Continue with [Check and hand over](#check-and-hand-over).

## Path B: GitHub Pages or another static host

### GitHub Pages (free, without Vercel)

Needs a GitHub account and nothing installed on the computer. If they are creating a GitHub account for the first time, tell them two things up front: their username appears in the app's URL (`username.github.io/purrhythm`), so a nickname is better than their real name, and anyone visiting that URL gets their own empty browser diary, never their entries.

**With a terminal and `gh`** (check `gh auth status`; if signed out, ask them to run `gh auth login`):

```bash
OWNER=$(gh api user --jq .login)
gh repo fork schulzjulian20-lab/purrhythm --clone=false
gh api -X POST "repos/$OWNER/purrhythm/pages" -f build_type=workflow
gh workflow enable pages.yml --repo "$OWNER/purrhythm"
gh workflow run pages.yml --repo "$OWNER/purrhythm"
sleep 5   # the run needs a moment to appear
RUN_ID=$(gh run list --repo "$OWNER/purrhythm" --workflow pages.yml --limit 1 --json databaseId --jq '.[0].databaseId')
gh run watch "$RUN_ID" --repo "$OWNER/purrhythm" --exit-status
gh api "repos/$OWNER/purrhythm/pages" --jq .html_url
```

- Run these in one terminal session, because the later commands need `OWNER` and `RUN_ID`. If `RUN_ID` is empty, wait and repeat that line.
- A new fork can take a moment to appear. Wait and repeat the command that failed.
- `409` when creating Pages means it already exists. Check that its `build_type` is `workflow`.
- If GitHub refuses to enable or start the workflow, have them open the **Actions** tab of the fork once and confirm that workflows may run. Then continue.

**Without a terminal**, guide them one click at a time and wait after each step:

1. Open the repository, click **Fork**, then **Create fork**.
2. In the fork: **Settings → Pages → Source: GitHub Actions**.
3. **Actions** tab, allow workflows if GitHub asks. On a phone, GitHub hides the workflow list by default: tap the menu / **All workflows** button first. Then choose **Publish to GitHub Pages → Run workflow**, and click the green **Run workflow** button in the box that opens.
4. Wait for the green tick. The address is `https://THEIR-NAME.github.io/purrhythm/`.

### Any other static host

The app is a folder of static files. Node.js 22.12 or newer is needed to build it.

```bash
git clone https://github.com/schulzjulian20-lab/purrhythm.git
cd purrhythm
npm ci
npm run build:static
```

Upload the contents of `out/` to any host with HTTPS. If the app will sit in a subfolder, build with `NEXT_PUBLIC_BASE_PATH=/subfolder npm run build:static`.

Continue with [Check and hand over](#check-and-hand-over).

## Path C: only this computer

Needs Node.js 22.12 or newer (`node --version`).

```bash
git clone https://github.com/schulzjulian20-lab/purrhythm.git
cd purrhythm
npm ci
npm run build
npm start
```

Open <http://localhost:3000>. If the port is taken, use `npm start -- -p 3100` and stay with that port: entries are tied to the exact URL, including the port. The app opens offline after the first visit. Explain how to start it again after a restart.

## Path D: push, sync and partner mode

Tell them first: they will run a service that stores health data, and protecting it is their job.

Follow [docs/DEPLOY.md](docs/DEPLOY.md) in order (raw: `https://raw.githubusercontent.com/schulzjulian20-lab/purrhythm/main/docs/DEPLOY.md`, German: `docs/DEPLOY.de.md`). It has every click, variable and command. Do one step at a time and check it before the next:

| Step | Needed for | Done when |
|---|---|---|
| 1. Supabase: `supabase/schema.sql`, sign-ups off, one account | everything | the SQL ran without an error and the user is listed |
| 2. Vercel: three Supabase variables, deploy | everything | they can sign in, and a sample entry shows up on a second device |
| 3. VAPID keys, `CRON_SECRET`, timer | push reminders | the test notification arrives and `net._http_response` shows `200` |
| 4. Three partner variables, `/partner` on the partner's phone | partner mode | a note arrives in the app |

What often goes wrong:

- Use a **new, empty** Supabase project. Never run `supabase/schema.sql` where other data lives.
- They paste secrets into Vercel and the Supabase SQL Editor themselves, never into this chat. Secret are `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`, `PARTNER_SECRET` and `TELEGRAM_BOT_TOKEN`. Never give one of them a name that starts with `NEXT_PUBLIC_`.
- If you have a terminal, offer to run `npx web-push generate-vapid-keys` into a private file outside the repository and let them copy the values from there.
- A changed variable only works after a new deployment.
- On iPhone, push only works in the app opened from the home screen, for `/partner` too.
- Vercel's free plan runs cron jobs only once a day. That is why Supabase runs the timer.
- Signed out, no entries may be readable. Delete the sample entries at the end.

## Check and hand over

1. If you have a tool that can check URLs, verify the address answers with `200`, along with `manifest.webmanifest` and `sw.js` below it.
2. The person opens the address and sees the welcome screen, in German or English depending on the browser (with a DE/EN switch at the top).
3. On the phone:
   - **iPhone:** open it in **Safari** → Share → **Add to Home Screen**. In the Google app, Discord and similar apps this option is missing. The app then shows **Copy link for Safari**.
   - **Android:** open it in Chrome → menu → **Install app** or **Add to Home screen**.
4. They open it from the home screen icon **before** entering anything. On iPhone the installed app and Safari keep separate storage.

Finish with a short summary:

- the address, and that this is the one to keep using
- where entries live: only on this device (Direct and paths A to C), or also in their own Supabase project (D). Nobody else can restore them
- save a backup now and then: Settings → Report & backup. The file is not encrypted
- estimates are estimates, not contraception

Then offer: "Shall I show you how it works? It takes two minutes." If yes, continue below.

## Explain the app

Read [docs/GUIDE.md](docs/GUIDE.md) first (raw: `https://raw.githubusercontent.com/schulzjulian20-lab/purrhythm/main/docs/GUIDE.md`, German: `docs/GUIDE.de.md`). It lists every feature with the exact names of the buttons. Use the names from the language their app is set to, and do not describe anything that is not in the guide.

**Do not recite the guide.** Have a conversation:

1. Ask one question: "What matters most to you: knowing when your next period comes, spotting patterns in how you feel, preparing a doctor's appointment, or tracking the pill?" If they say "just show me", use the first row.
2. Show the three things that fit, one per message. Say where to tap and what will happen, then let them try it before you go on.

| What matters to them | Show in this order |
|---|---|
| Next period | Log your last period in the calendar → read the ring (solid = logged, dotted = estimated, ± = margin) → add earlier periods for a better estimate |
| Patterns | Log a day via the **+** button → customize logging and add custom symptoms → History, Body tab, day finder |
| Doctor's appointment | Log bleeding and pain → History, doctor's report → print or share, intimacy is off by default |
| Pill | Turn on pill mode in Settings → log today's pill on Today → pack view in History |

3. Finish with the two things everyone needs: how to save a backup, and the **App guide** in Settings. It holds nine cards that jump straight to a feature, so they can find the rest on their own.
4. If they ask about reminders, be honest: without a server, an alarm in Apple Reminders or the clock app is the simplest way. The app has no calendar export. Automatic push needs path D.
5. After that, answer questions as they come. Offer an extra when it fits: custom symptoms, a daily note, the day/night button at the top, the searchable Cycle guide, four small games. Under Settings → Display & appearance they can choose one of four accent colors (Lavender, Sage, Rose, Slate) and turn off **Show the cat** and **Show games**.

Boundaries:

- Explain the app, not their body. For medical questions, point to the Cycle guide in the app, which names its sources, and to a doctor. Do not interpret their entries or confirm a pregnancy, a fertile day or a safe day.
- They do not need to tell you any dates or symptoms. If they offer a screenshot, mention that it contains health data and that they can describe the button instead.
- If something in the app differs from the guide, say so. They may have an older version, see [Updating later](#updating-later).

## Updating later

Save a backup first.

- **Direct:** updates by itself when opened online.
- **A and D (Vercel):** the copy is a separate repository, so GitHub shows no sync button. In a clone of **their** repository, run the commands below. Vercel then deploys by itself. This replaces any changes they made to the code.

  ```bash
  git remote add upstream https://github.com/schulzjulian20-lab/purrhythm.git
  git fetch upstream
  git restore --source upstream/main --staged --worktree .
  git commit -m "Update Purrhythm"
  git push
  ```

- **B (GitHub Pages):** **Sync fork** on the website or `gh repo sync OWNER/purrhythm`, then run **Publish to GitHub Pages** again. If GitHub reports a conflict, choose **Discard commits** or add `--force`. This drops their own code changes.
- **B (other host) and C:** download the current version again, run `npm ci`, and build as before. For B, upload the result.

Entries stay on the device as long as the address stays the same.
