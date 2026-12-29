/**
 * Karte „Push-Nachrichten“ unter den Erinnerungen: bleibt, bis sie weggeklickt wird, danach steht dort nur noch ein Link.
 * Merkhilfe auf diesem Gerät. Der Anfang `cycle` sorgt dafür, dass „Alle Daten löschen“ sie mitnimmt.
 */
export const PUSH_NOTE_KEY = "cycle_push_note_v2";

export function pushNoteDismissed(): boolean {
  try {
    return typeof window !== "undefined" && localStorage.getItem(PUSH_NOTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissPushNote(): void {
  try {
    localStorage.setItem(PUSH_NOTE_KEY, "1");
  } catch {
    /* blockierter Speicher: dann eben nur bis zum Neuladen */
  }
}
