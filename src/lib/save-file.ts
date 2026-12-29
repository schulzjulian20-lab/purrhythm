import { currentPlatform, isStandalone } from "./platform";

/**
 * Gibt eine Datei ans Gerät weiter: über das Teilen-Menü oder als Download. `false`: abgebrochen, Fehler: nicht möglich.
 */
export async function saveFile(file: File, title: string): Promise<boolean> {
  const ios = currentPlatform() === "ios";
  try {
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      // iPhone: ein Titel neben der Datei gilt manchen Zielen als eigener Text, dann fehlt die Datei
      await navigator.share(ios ? { files: [file] } : { files: [file], title });
      return true;
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return false;
    throw e;
  }
  // Als App auf dem Home-Bildschirm scheitert der Download still oder zeigt Rohtext ohne Weg zurück: lieber ehrlich melden
  if (ios && isStandalone()) throw new Error("file sharing unavailable");
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
