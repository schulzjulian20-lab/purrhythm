# Notes for coding agents

Purrhythm is a private cycle diary: Next.js, React, TypeScript, Tailwind. It must work fully in the browser, without an account or server. Helping someone install or understand the app? Read [AI-SETUP.md](AI-SETUP.md) instead.

This Next.js version may be newer than what you know. Its documentation is in `node_modules/next/dist/docs/`.

## Commands

```bash
npm ci
npm run dev            # development server
npm run check          # types, lint, tests: must pass before you finish
npm run build          # Next.js build
npm run build:static   # static files in out/
```

`NEXT_PUBLIC_ENABLE_DEMO=1 npm run dev`, then `/?demo=cycle` or `/?demo=pill`, shows nine months of sample entries. Nothing is saved there. `NEXT_PUBLIC_DEMO_ONLY=1` builds the public demo page (`.github/workflows/pages.yml` does this for the original repository only, forks get the real app).

## Where things are

| Path | Content |
|---|---|
| `src/lib/cycle-engine.ts`, `src/lib/rules/` | Calculation, no UI |
| `src/lib/store.tsx` | State, IndexedDB, optional sync |
| `src/lib/i18n/de.ts`, `en.ts` | All interface texts |
| `src/lib/content/` | Medical texts and their sources |
| `src/components/` | Interface. `cycle-app.tsx` ties it together |
| `src/app/globals.css`, `dither.css` | Styles. Solid = logged, dotted = estimated |
| `supabase/`, `src/app/api/` | Optional server part |

## Rules

- No hardcoded text in components. Add every text in German and English; a test checks this.
- Never change a test only to make it pass. New calculation rules need a test that fails without them.
- Medical statements need a source you have opened and read, in `src/lib/content/sources.ts`. Both languages must say the same.
- No third-party requests, analytics or remote fonts.
- Never use real cycle data. No secrets in the repository.
- Layouts must work down to 320 px wide. Check day and night, German and English, and `prefers-reduced-motion`.
- New or changed features also belong in `docs/GUIDE.md` and `docs/GUIDE.de.md`.
- Comments and test names are in German; English is fine too.
