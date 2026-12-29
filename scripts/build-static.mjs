// Baut die App als reine Dateien nach out/, für jeden einfachen Webspace (z. B. GitHub Pages).
// Liegt sie dort in einem Unterordner: NEXT_PUBLIC_BASE_PATH=/purrhythm
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
if (base && !/^(\/[\w.-]+)+$/.test(base)) throw new Error(`NEXT_PUBLIC_BASE_PATH must look like /name, got "${base}"`);

// Server-Teile lassen sich nicht exportieren. Gebaut wird deshalb eine Kopie ohne sie.
const work = ".static-build";
const serverOnly = [join("src", "app", "api"), join("src", "app", "partner")];
const env = { ...process.env, STATIC_EXPORT: "1", NEXT_PUBLIC_BASE_PATH: base };
// Ohne Server keine Anmeldung, Erinnerungen oder Partner-Zettel, auch wenn die Variablen gesetzt sind
for (const k of Object.keys(env)) if (/SUPABASE|VAPID|PARTNER/.test(k)) env[k] = "";

// Impressum einer öffentlich betriebenen Seite: Der Text kommt nur aus der Umgebung und steht nie im Repo.
const imprint = (env.IMPRINT ?? "").trim();
delete env.IMPRINT;
if (imprint) env.NEXT_PUBLIC_IMPRINT_URL = `${base}/imprint.html`;
const imprintPage = () => {
  const text = imprint.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  return `<!doctype html>
<html lang="de">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Impressum · Purrhythm</title>
<style>
:root { color-scheme: light dark }
body { max-width: 34rem; margin: 0 auto; padding: 3rem 1.5rem; font: 1.05rem/1.6 system-ui, sans-serif }
p { white-space: pre-line; overflow-wrap: anywhere }
</style>
<h1>Impressum</h1>
<p>${text}</p>
<p><a href="${base}/">Purrhythm</a></p>
</html>
`;
};

rmSync(work, { recursive: true, force: true });
rmSync("out", { recursive: true, force: true });
mkdirSync(work);
try {
  for (const f of ["public", "scripts", "next.config.ts", "tsconfig.json", "package.json"]) cpSync(f, join(work, f), { recursive: true });
  cpSync("src", join(work, "src"), { recursive: true, filter: (p) => !serverOnly.includes(p) && !p.endsWith(".test.ts") });
  rmSync(join(work, "public", "sw.js"), { force: true });
  const run = (...args) => execFileSync(process.execPath, args, { cwd: work, env, stdio: "inherit" });
  run(join("..", "node_modules", "next", "dist", "bin", "next"), "build");
  run(join("scripts", "make-sw.mjs"), join("out", "sw.js"));
  writeFileSync(join(work, "out", ".nojekyll"), "");
  if (imprint) writeFileSync(join(work, "out", "imprint.html"), imprintPage());
  renameSync(join(work, "out"), "out");
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log("Done: out/");
