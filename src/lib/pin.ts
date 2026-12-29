import { getKV, setKV } from "./db";

/**
 * Die App-PIN gibt es nicht mehr. Hat ein Gerät noch einen früher gespeicherten Code,
 * wird er beim Start gelöscht, damit nichts mehr gesperrt werden kann.
 */
export async function clearLegacyPin(): Promise<void> {
  if (await getKV("pin")) await setKV("pin", null);
}
