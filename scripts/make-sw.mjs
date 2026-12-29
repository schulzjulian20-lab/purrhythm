// Erzeugt public/sw.js nach dem Build: trägt alle App-Dateien ein, damit die App komplett offline läuft.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

// Der statische Export legt die Datei neben die fertigen Seiten statt nach public/
const target = process.argv[2] ?? "public/sw.js";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const list = (dir, prefix, filter = () => true) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith("."))
    .map((e) => prefix + relative(dir, join(e.parentPath, e.name)).split(sep).join("/"))
    .filter(filter);

const files = [
  "/",
  "/manifest.webmanifest",
  "/manifest.de.webmanifest",
  "/favicon.ico",
  ...list(".next/static", "/_next/static/", (f) => !f.endsWith(".map")),
  ...list("public/icons", "/icons/"),
  ...list("public/cat-art/opt", "/cat-art/opt/"),
].map((f) => base + f).sort();

const template = readFileSync("scripts/sw-template.js", "utf8");
const build = createHash("sha256")
  .update(readFileSync(".next/BUILD_ID", "utf8") + template + files.join("\n"))
  .digest("hex")
  .slice(0, 12);

const appName = /APP_NAME = ("[^"]*")/.exec(readFileSync("src/lib/brand.ts", "utf8"))[1];
writeFileSync(target, template.replace("__BASE__", base).replace("__APP_NAME__", appName).replace("__BUILD__", build).replace("__FILES__", JSON.stringify(files)));
console.log(`sw.js: ${files.length} Dateien offline (${build})`);
