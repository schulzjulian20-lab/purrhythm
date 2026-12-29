/**
 * Bittet den Browser, die Daten nicht von sich aus zu löschen, wenn der Speicher knapp wird.
 * Ohne Konto liegen sie nur hier. Der Browser darf ablehnen, deshalb bleibt die Sicherungsdatei wichtig.
 */
export async function keepStorage(): Promise<boolean> {
  try {
    const s = navigator.storage;
    if (!s?.persist) return false;
    return (await s.persisted()) || (await s.persist());
  } catch {
    return false;
  }
}
