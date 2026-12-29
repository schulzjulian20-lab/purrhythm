# Contributing

Bug reports, translations and small improvements are welcome. For larger changes, please open an issue first. English and German are both fine.

**Never post real cycle data.** Use sample dates in issues, screenshots and tests.

## Rules

- **Calculations:** add a test that fails without your change. The rules live in `src/lib/cycle-engine.ts` and `src/lib/rules/`.
- **Medical statements:** every one needs a source you have opened and read, listed in `src/lib/content/sources.ts`. The German and English versions must say the same thing.
- **Text:** no hardcoded strings in components. Add every text to both `src/lib/i18n/de.ts` and `src/lib/i18n/en.ts`.
- **Privacy:** the app must work fully without a server and must not contact third parties.
- **Guide:** new or changed features also belong in `docs/GUIDE.md` and `docs/GUIDE.de.md`.
- Code comments and test names are in German. English ones are fine too.

Working with a coding assistant? Point it to [AGENTS.md](../AGENTS.md).

## Before a pull request

```bash
npm ci
npm run check
npm run build
```

By contributing, you agree that your code is released under the MIT license.
