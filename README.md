![Purrhythm by night and by day: a cycle ring with a cat, the current phase and the next period with its margin of error](docs/images/01-overview-day-night.webp)

[Deutsch](docs/README.de.md)

Purrhythm is a free, open source diary for your period, cycle or pill. **No account, no tracking, no cloud.** Everything you log stays in your browser and works offline.

**[Open the app](https://schulzjulian20-lab.github.io/purrhythm/)** · **[Try the demo](https://schulzjulian20-lab.github.io/purrhythm/?demo=cycle)** (sample data, nothing is saved) · **[Watch the 1-min video](https://youtu.be/G1IW15OI5uk)** · **[See every feature](docs/GUIDE.md)**

## Start now

Open **[schulzjulian20-lab.github.io/purrhythm](https://schulzjulian20-lab.github.io/purrhythm/)** on your phone and add it to your home screen:

- **iPhone:** open it in **Safari** → Share → **Add to Home Screen**. Then open it from the new icon **before** you log anything, because Safari and the installed app store data separately.
- **Android:** open it in Chrome → menu → **Install app** or **Add to Home screen**.

That's it. The page only delivers the app and never sees your entries.

## What it does

### See what happened and what is likely

![A calendar with logged and estimated days next to the history of past cycles](docs/images/02-calendar-history.webp)

Solid means logged, dotted means estimated. Every forecast shows its margin of error, and the history compares your cycles at a glance.

### Take the pill? Track the pack

![Pill mode: today's pill and a blister pack with taken and remaining pills](docs/images/03-pill-mode-blister.webp)

Pill mode replaces ovulation and fertile days with a real blister view. Mark each pill as taken, late or missed, for `21 + 7`, `24 + 4` or non-stop packs.

### Log what matters to you

![Customize logging with a custom symptom, and a day with bleeding, mood, symptoms and a note](docs/images/04-customize-logging.webp)

Bleeding, mood, energy, pain, symptoms, sex and a daily note. Hide what you don't need, change the order and add up to eight symptoms of your own.

### Make it yours

![Four accent colors: Lavender, Sage, Rose and Slate, the last one without cat and games](docs/images/05-make-it-yours.webp)

Four accent colors, day and night, German and English. Prefer it plain? Hide the cat, the mood card or the games.

### Take it to your doctor

![Reminder tips, backup and a printable cycle report](docs/images/06-reminders-report-privacy.webp)

Print or share a report of the last 12 months, and save a backup file whenever you like. The built-in Cycle guide answers common questions and names a source for every medical statement.

### Take a break

![Four small games: Block Garden, Moon Merge, Pastel Sort and Star Path](docs/images/07-offline-games.webp)

Four small offline games without ads. Switch them off and the tab disappears.

## Let your AI help

Paste this into Claude, ChatGPT, Gemini or any other assistant:

```text
Help me set up Purrhythm: https://github.com/schulzjulian20-lab/purrhythm
Read this first and follow it: https://raw.githubusercontent.com/schulzjulian20-lab/purrhythm/main/AI-SETUP.md
Do as much as you can yourself and ask me only what you really need to know.
```

Already have it? This gives you a short tour, without sharing any entries:

```text
Explain the app Purrhythm to me, step by step and in simple words.
Read this first and follow the section "Explain the app": https://raw.githubusercontent.com/schulzjulian20-lab/purrhythm/main/AI-SETUP.md
Ask me first what matters most to me.
```

> AI assistants: your instructions are in [AI-SETUP.md](AI-SETUP.md).

## Optional: push, sync and partner mode

Without a server, a browser cannot remind you while the app is closed. A daily alarm in Apple Reminders or your phone's clock app does the job.

Want it automatic? Your own free copy on Vercel and Supabase adds:

- **Push reminders** on your lock screen for your pill, your period and PMS
- **Sync** between your devices
- **Partner mode:** your partner sends you little notes from their own page at `/partner`, and you can let them know when you feel low. They never see any cycle data.

**[Step-by-step setup](docs/DEPLOY.md)**

## Host it yourself

**Vercel, without a server part:** click, leave everything else as it is and get your own address in about a minute. You can add push and sync later.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fschulzjulian20-lab%2Fpurrhythm)

**GitHub Pages:**

1. Fork this repository.
2. In your fork, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions**, allow workflows if asked, then choose **Publish to GitHub Pages → Run workflow**. On a phone, the list is behind **All workflows**.
4. Open `https://YOUR-NAME.github.io/purrhythm/`.

**Any other web host:** run `npm ci` and `npm run build:static`, then upload the contents of `out/` to any HTTPS host. For a subfolder, build with `NEXT_PUBLIC_BASE_PATH=/subfolder`.

**Your computer:** with [Node.js](https://nodejs.org) 22.12 or newer, run `npm ci`, `npm run build` and `npm start`, then open <http://localhost:3000>.

## Your data

- Your entries stay in the browser you use, tied to the exact address. The app contains no analytics.
- Nobody can restore them for you. Save a backup now and then, and always before you change your phone or the address: **Settings → Report & backup**.
- The backup file is not encrypted. Keep it somewhere safe.

## How the estimates work

The calculation is plain arithmetic in [`src/lib/cycle-engine.ts`](src/lib/cycle-engine.ts), without AI.

| Estimate | Rule |
|---|---|
| Next period | Average of your last 6 cycles, with recent ones counting more. Before the first full cycle, your own starting value. |
| Margin (± days) | How much your last 12 cycles varied, at least ±2 days. With fewer than 3 cycles it is at least ±3 to ±5. |
| Ovulation | 13 days before the expected period. |
| Fertile days | The 5 days before ovulation, the day itself, and one extra day because ovulation can shift. |
| Which cycles count | Cycles of 15 to 90 days. If one is much longer than your others, the app asks whether an entry is missing. |

The app shows no fertile days if your cycles average under 24 or over 38 days, if they vary a lot, or until you have logged three cycles after stopping the pill. If your entries show no usable rhythm, it says so instead of guessing.

**Limits:** A calendar cannot detect ovulation. Stress, illness or travel can shift it by days, and the app will not notice. A personal open-source project for keeping a diary. Not tested or approved as a medical device. Not suitable for contraception or family planning. Sources behind the medical texts are listed in the app and in [`src/lib/content/sources.ts`](src/lib/content/sources.ts).

## Development

```bash
npm ci
npm run dev      # development server, without offline mode
npm run check    # types, lint, tests
```

Built with Next.js, React and TypeScript. Contributions are welcome: [CONTRIBUTING.md](.github/CONTRIBUTING.md). Security issues: [SECURITY.md](.github/SECURITY.md).

## License

Code: [MIT](LICENSE), © Julian Schulz. The cat illustrations, app icons and screenshots are licensed separately under [CC BY-NC 4.0](docs/LICENSE-ASSETS) and may not be used commercially, see [NOTICE](NOTICE).
