![Purrhythm bei Nacht und bei Tag: ein Zyklusring mit Katze, die aktuelle Phase und die nächste Periode mit ihrer Ungenauigkeit](images/01-overview-day-night.webp)

[English](../README.md)

Purrhythm ist ein kostenloses, quelloffenes Tagebuch für Periode, Zyklus oder Pille. **Ohne Konto, ohne Tracking, ohne Cloud.** Was du einträgst, bleibt in deinem Browser und funktioniert auch offline.

**[App öffnen](https://schulzjulian20-lab.github.io/purrhythm/)** · **[Demo ausprobieren](https://schulzjulian20-lab.github.io/purrhythm/?demo=cycle)** (Beispieldaten, nichts wird gespeichert) · **[1-Min.-Video ansehen](https://youtu.be/G1IW15OI5uk)** · **[Alle Funktionen](GUIDE.de.md)**

## Sofort loslegen

Öffne **[schulzjulian20-lab.github.io/purrhythm](https://schulzjulian20-lab.github.io/purrhythm/)** am Handy und lege die App auf deinen Home-Bildschirm:

- **iPhone:** in **Safari** öffnen → Teilen → **Zum Home-Bildschirm**. Öffne sie danach über das neue Symbol, **bevor** du etwas einträgst, denn Safari und die installierte App speichern getrennt.
- **Android:** in Chrome öffnen → Menü → **App installieren** oder **Zum Startbildschirm hinzufügen**.

Das war's. Die Seite liefert nur die App aus und sieht deine Einträge nie.

## Was die App kann

Die Bilder zeigen die englische Fassung. In der App schaltest du jederzeit auf Deutsch um.

### Sehen, was war und was wahrscheinlich kommt

![Ein Kalender mit eingetragenen und geschätzten Tagen neben dem Verlauf vergangener Zyklen](images/02-calendar-history.webp)

Glatt ist eingetragen, gepunktet ist geschätzt. Jede Vorhersage zeigt ihre Ungenauigkeit, und der Verlauf vergleicht deine Zyklen auf einen Blick.

### Mit Pille: dein Blister im Blick

![Pillenmodus: die Pille von heute und ein Blister mit genommenen und übrigen Pillen](images/03-pill-mode-blister.webp)

Der Pillenmodus zeigt statt Eisprung und fruchtbarer Tage einen echten Blister. Trag jede Pille als genommen, verspätet oder vergessen ein, für `21 + 7`, `24 + 4` oder durchgehende Einnahme.

### Eintragen, was dir wichtig ist

![Eintragen anpassen mit eigenem Symptom, daneben ein Tag mit Blutung, Stimmung, Symptomen und Notiz](images/04-customize-logging.webp)

Blutung, Stimmung, Energie, Schmerzen, Symptome, Sex und eine Notiz zum Tag. Blende aus, was du nicht brauchst, ändere die Reihenfolge und leg bis zu acht eigene Symptome an.

### So, wie du es magst

![Vier Akzentfarben: Lavendel, Salbei, Rosé und Schiefer, die letzte ohne Katze und Spiele](images/05-make-it-yours.webp)

Vier Akzentfarben, Tag und Nacht, Deutsch und Englisch. Lieber schlicht? Dann blende die Katze, die Stimmungskarte oder die Spiele aus.

### Für den Arzttermin

![Tipps für Erinnerungen, Sicherung und ein Zyklusbericht zum Ausdrucken](images/06-reminders-report-privacy.webp)

Drucke oder teile einen Bericht der letzten 12 Monate und speichere jederzeit eine Sicherung. Das eingebaute Zyklus-Wissen beantwortet häufige Fragen und nennt zu jeder medizinischen Aussage eine Quelle.

### Kurz abschalten

![Vier kleine Spiele: Blockgarten, Mond-Merge, Pastell-Sortieren und Sternen-Pfad](images/07-offline-games.webp)

Vier kleine Offline-Spiele ohne Werbung. Schaltest du sie aus, verschwindet der Tab.

## Lass dir von deiner KI helfen

Kopiere das in Claude, ChatGPT, Gemini oder einen anderen Assistenten:

```text
Hilf mir, Purrhythm einzurichten: https://github.com/schulzjulian20-lab/purrhythm
Lies zuerst diese Anleitung und halte dich daran: https://raw.githubusercontent.com/schulzjulian20-lab/purrhythm/main/AI-SETUP.md
Mach so viel wie möglich selbst und frag mich nur, was du wirklich wissen musst.
```

Schon eingerichtet? So bekommst du eine kurze Führung, ohne Einträge zu verraten:

```text
Erklär mir die App Purrhythm Schritt für Schritt und in einfachen Worten.
Lies zuerst das hier und halte dich an den Abschnitt „Explain the app“: https://raw.githubusercontent.com/schulzjulian20-lab/purrhythm/main/AI-SETUP.md
Frag mich zuerst, was mir am wichtigsten ist.
```

> KI-Assistenten: Eure Anleitung steht in [AI-SETUP.md](../AI-SETUP.md).

## Freiwillig: Push, Abgleich und Partner-Modus

Ohne Server kann ein Browser dich nicht erinnern, wenn die App zu ist. Ein täglicher Wecker in Apple Erinnerungen oder in der Uhr-App deines Handys reicht dafür.

Lieber automatisch? Deine eigene kostenlose Kopie auf Vercel und Supabase bringt dazu:

- **Push-Erinnerungen** auf dem Sperrbildschirm für Pille, Periode und PMS
- **Abgleich** zwischen deinen Geräten
- **Partner-Modus:** Dein Partner oder deine Partnerin schickt dir über eine eigene Seite unter `/partner` kleine Zettel, und du kannst Bescheid geben, wenn es dir nicht gut geht. Zyklusdaten sind dort nie zu sehen.

**[Schritt für Schritt einrichten](DEPLOY.de.md)**

## Selbst hosten

**Vercel, ohne Server-Teil:** klicken, alles Weitere so lassen, und nach etwa einer Minute hast du deine eigene Adresse. Push und Abgleich kannst du später ergänzen.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fschulzjulian20-lab%2Fpurrhythm)

**GitHub Pages:**

1. Forke dieses Repository.
2. Öffne in deinem Fork **Settings → Pages** und stelle **Source** auf **GitHub Actions**.
3. Öffne **Actions**, erlaube die Workflows, falls GitHub fragt, und wähle **Publish to GitHub Pages → Run workflow**. Am Handy steckt die Liste hinter **All workflows**.
4. Öffne `https://DEIN-NAME.github.io/purrhythm/`.

**Anderer Webspace:** `npm ci` und `npm run build:static` ausführen, dann den Inhalt von `out/` auf einen HTTPS-Webspace hochladen. Für einen Unterordner mit `NEXT_PUBLIC_BASE_PATH=/unterordner` bauen.

**Dein Computer:** Mit [Node.js](https://nodejs.org) ab Version 22.12 `npm ci`, `npm run build` und `npm start` ausführen, dann <http://localhost:3000> öffnen.

## Deine Daten

- Deine Einträge bleiben im Browser, den du benutzt, und hängen fest an der jeweiligen Adresse. Die App enthält keine Analyse-Dienste.
- Niemand kann sie für dich wiederherstellen. Speichere ab und zu eine Sicherung, und immer vor einem Wechsel von Handy oder Adresse: **Einstellungen → Bericht & Sicherung**.
- Die Sicherungsdatei ist nicht verschlüsselt. Bewahre sie sicher auf.

## So wird geschätzt

Die Rechnung ist einfache Arithmetik in [`src/lib/cycle-engine.ts`](../src/lib/cycle-engine.ts), ohne KI.

| Schätzung | Regel |
|---|---|
| Nächste Periode | Durchschnitt deiner letzten 6 Zyklen, neuere zählen mehr. Vor dem ersten vollen Zyklus dein eigener Startwert. |
| Ungenauigkeit (± Tage) | Wie stark deine letzten 12 Zyklen schwankten, mindestens ±2 Tage. Bei weniger als 3 Zyklen mindestens ±3 bis ±5. |
| Eisprung | 13 Tage vor der erwarteten Periode. |
| Fruchtbare Tage | Die 5 Tage vor dem Eisprung, der Tag selbst und ein Tag zusätzlich, weil er sich verschieben kann. |
| Welche Zyklen zählen | Zyklen von 15 bis 90 Tagen. Ist einer viel länger als die anderen, fragt die App, ob ein Eintrag fehlt. |

Die App zeigt keine fruchtbaren Tage, wenn deine Zyklen im Schnitt kürzer als 24 oder länger als 38 Tage sind, wenn sie stark schwanken oder solange du nach dem Absetzen der Pille noch keine drei Zyklen eingetragen hast. Ergeben die Einträge keinen brauchbaren Rhythmus, sagt sie das, statt zu raten.

**Grenzen:** Ein Kalender kann den Eisprung nicht erkennen. Stress, Krankheit oder Reisen können ihn um Tage verschieben, ohne dass die App es merkt. Privates Open-Source-Projekt zum Tagebuchführen. Nicht als Medizinprodukt geprüft oder zugelassen. Nicht zur Verhütung oder Familienplanung geeignet. Die Quellen der medizinischen Texte stehen in der App und in [`src/lib/content/sources.ts`](../src/lib/content/sources.ts).

## Entwicklung

```bash
npm ci
npm run dev      # Entwicklungsserver, ohne Offline-Modus
npm run check    # Typen, Lint, Tests
```

Gebaut mit Next.js, React und TypeScript. Beiträge sind willkommen: [CONTRIBUTING.md](../.github/CONTRIBUTING.md). Sicherheitslücken: [SECURITY.md](../.github/SECURITY.md).

## Lizenz

Code: [MIT](../LICENSE), © Julian Schulz. Katzenbilder, App-Icons und Bildschirmfotos stehen getrennt davon unter [CC BY-NC 4.0](LICENSE-ASSETS) und dürfen nicht kommerziell genutzt werden, siehe [NOTICE](../NOTICE).
