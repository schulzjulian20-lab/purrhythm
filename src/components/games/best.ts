/** Bestwerte und Fortschritt der Minispiele lokal auf dem Gerät. */
export function readBest(key: string): number {
  try {
    const n = Number(localStorage.getItem(key));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function writeBest(key: string, value: number) {
  try {
    if (value > readBest(key)) localStorage.setItem(key, String(Math.floor(value)));
  } catch {
    /* privater Modus */
  }
}

export function readLevel(key: string): number {
  try {
    const n = Number(localStorage.getItem(key));
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
  } catch {
    return 1;
  }
}

export function writeLevel(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* privater Modus */
  }
}
