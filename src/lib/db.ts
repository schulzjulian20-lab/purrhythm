import { uid } from "./uid";
import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore, type StoreNames } from "idb";
import { cleanLibido, cleanSexActivities } from "./catalog";
import type { FlowIntensity } from "./cycle-engine";
import type { PillStatus } from "./pill";
import { isEmptyLog, DEFAULT_APP_PROFILE, type DailyLogRow, type LogPatch, type LoveNote, type OutboxOp, type PeriodDayPatch, type PeriodDayRow, type Profile } from "./types";

interface AppDB extends DBSchema {
  kv: { key: string; value: unknown };
  period_days: { key: string; value: PeriodDayRow };
  daily_logs: { key: string; value: DailyLogRow };
  love_notes: { key: string; value: LoveNote; indexes: { by_created: string } };
  outbox: { key: number; value: OutboxOp };
}

const NAME = "cycle";
let dbPromise: Promise<IDBPDatabase<AppDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<AppDB>> {
  if (!dbPromise) {
    dbPromise = openDB<AppDB>(NAME, 1, {
      upgrade(db) {
        db.createObjectStore("kv");
        db.createObjectStore("period_days", { keyPath: "date" });
        db.createObjectStore("daily_logs", { keyPath: "date" });
        const notes = db.createObjectStore("love_notes", { keyPath: "id" });
        notes.createIndex("by_created", "created_at");
        db.createObjectStore("outbox", { keyPath: "id", autoIncrement: true });
      },
    });
  }
  return dbPromise;
}

export interface LocalSnapshot {
  profile: Profile | null;
  periodDays: PeriodDayRow[];
  dailyLogs: DailyLogRow[];
  notes: LoveNote[];
  /** Datengeneration: wechselt mit „Alle Daten löschen“. */
  epoch?: string;
}

export async function loadSnapshot(): Promise<LocalSnapshot> {
  // Eine Transaktion: sonst könnte ein anderer Tab zwischen den Tabellen schreiben oder löschen
  const tx = (await getDB()).transaction(["kv", "period_days", "daily_logs", "love_notes"], "readonly");
  const [epoch, profile, periodDays, dailyLogs, notes] = await Promise.all([
    tx.objectStore("kv").get(EPOCH) as Promise<string | undefined>,
    tx.objectStore("kv").get("profile") as Promise<Profile | undefined>,
    tx.objectStore("period_days").getAll(),
    tx.objectStore("daily_logs").getAll(),
    tx.objectStore("love_notes").getAll(),
    tx.done,
  ]);
  return {
    epoch,
    profile: profile ?? null,
    periodDays: periodDays.sort((a, b) => a.date.localeCompare(b.date)),
    dailyLogs: dailyLogs.sort((a, b) => a.date.localeCompare(b.date)),
    notes: notes.sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

/*
 * Schreiben bei mehreren offenen Tabs: Jede Änderung liest in derselben Transaktion den aktuellen Stand
 * und führt nur das Geänderte ein. `epoch` ist die Datengeneration, die der Tab beim Laden gesehen hat:
 * Wurde seither alles gelöscht, wird nichts geschrieben (sonst kämen gelöschte Daten zurück).
 */
const EPOCH = "epoch";

type OutboxStore = IDBPObjectStore<AppDB, StoreNames<AppDB>[], "outbox", "readwrite">;

/** Mehrfache Änderungen am selben Eintrag zusammenfassen: nur die letzte zählt. */
async function queueOps(store: OutboxStore, ops: OutboxOp[]): Promise<void> {
  if (!ops.length) return;
  const last = new Map<string, OutboxOp>();
  for (const o of ops) {
    const k = `${o.table}|${o.key}`;
    last.delete(k);
    last.set(k, o);
  }
  let cursor = await store.openCursor();
  while (cursor) {
    if (last.has(`${cursor.value.table}|${cursor.value.key}`)) await cursor.delete();
    cursor = await cursor.continue();
  }
  for (const o of last.values()) await store.add(o);
}

async function writeTx(epoch: string | undefined, names: StoreNames<AppDB>[]) {
  const db = await getDB();
  const tx = db.transaction([...new Set<StoreNames<AppDB>>([...names, "kv", "outbox"])], "readwrite");
  const stale = (await tx.objectStore("kv").get(EPOCH)) !== epoch;
  return { tx, stale };
}

/** Profil ändern. Eine Funktion bekommt den aktuellen Stand (für verschachtelte Einstellungen). */
export type ProfilePatch = Partial<Profile> | ((current: Profile) => Partial<Profile>);

export const applyProfilePatch = (current: Profile, patch: ProfilePatch, now: string): Profile => ({
  ...current,
  ...(typeof patch === "function" ? patch(current) : patch),
  updated_at: now,
});

export async function mergeProfile(epoch: string | undefined, patch: ProfilePatch, outbox: boolean, now = new Date().toISOString()): Promise<Profile | null> {
  const { tx, stale } = await writeTx(epoch, []);
  let next: Profile | null = null;
  if (!stale) {
    const current = (await tx.objectStore("kv").get("profile")) as Profile | undefined;
    next = applyProfilePatch(current ?? DEFAULT_APP_PROFILE, patch, now);
    await tx.objectStore("kv").put(next, "profile");
    if (outbox) await queueOps(tx.objectStore("outbox"), [{ table: "profile", op: "upsert", key: "profile", payload: next }]);
  }
  await tx.done;
  return next;
}

/** Nur ganze Stufen 1–5 speichern; alles andere wird zu „nicht gewählt“. */
const clampLevel = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5 ? v : null;
const PILL_STATES: readonly PillStatus[] = ["taken", "late", "missed"];
const cleanPill = (v: PillStatus | null | undefined): PillStatus | null => (v && PILL_STATES.includes(v) ? v : null);

export type DailyLogPatch = LogPatch | ((current: DailyLogRow | undefined) => LogPatch);

/** Änderung in einen Tageseintrag einarbeiten; null, wenn danach alle Felder leer sind. */
export function mergeLog(existing: DailyLogRow | undefined, date: string, change: DailyLogPatch, now: string): DailyLogRow | null {
  const patch = typeof change === "function" ? change(existing) : change;
  const pick = <K extends keyof LogPatch>(k: K) => (patch[k] !== undefined ? patch[k] : existing?.[k]);
  const merged: DailyLogRow = {
    date,
    symptoms: patch.symptoms ?? existing?.symptoms ?? [],
    moods: patch.moods ?? existing?.moods ?? [],
    discharge: pick("discharge") ?? null,
    note: pick("note") ?? null,
    energy_level: clampLevel(pick("energy_level")),
    pain_level: clampLevel(pick("pain_level")),
    pill_status: cleanPill(pick("pill_status")),
    sex_activities: cleanSexActivities(pick("sex_activities")),
    libido: cleanLibido(pick("libido")),
    updated_at: now,
  };
  return isEmptyLog(merged) ? null : merged;
}

export async function mergeDailyLog(
  epoch: string | undefined,
  date: string,
  patch: DailyLogPatch,
  outbox: boolean,
  now = new Date().toISOString(),
): Promise<{ row: DailyLogRow | null } | null> {
  const { tx, stale } = await writeTx(epoch, ["daily_logs"]);
  let result: { row: DailyLogRow | null } | null = null;
  if (!stale) {
    const logs = tx.objectStore("daily_logs");
    const existing = await logs.get(date);
    const row = mergeLog(existing, date, patch, now);
    result = { row };
    if (row) await logs.put(row);
    else await logs.delete(date);
    if (outbox && (row || existing)) {
      await queueOps(tx.objectStore("outbox"), [
        row ? { table: "daily_logs", op: "upsert", key: date, payload: row } : { table: "daily_logs", op: "delete", key: date },
      ]);
    }
  }
  await tx.done;
  return result;
}

/** Periodentage setzen (`flow`) oder entfernen (null), samt Outbox in einer Transaktion. */
export async function mergePeriodDays(
  epoch: string | undefined,
  dates: string[],
  flow: FlowIntensity | null,
  outbox: boolean,
  now = new Date().toISOString(),
): Promise<boolean> {
  const { tx, stale } = await writeTx(epoch, ["period_days"]);
  if (!stale) {
    const days = tx.objectStore("period_days");
    const ops: OutboxOp[] = [];
    for (const date of dates) {
      if (flow) {
        const old = await days.get(date);
        const row: PeriodDayRow = { ...old, date, flow_intensity: flow, created_at: old?.created_at ?? now };
        await days.put(row);
        ops.push({ table: "period_days", op: "upsert", key: date, payload: row });
      } else {
        await days.delete(date);
        ops.push({ table: "period_days", op: "delete", key: date });
      }
    }
    if (outbox) await queueOps(tx.objectStore("outbox"), ops);
  }
  await tx.done;
  return !stale;
}

/** Antworten an vorhandenen Periodentagen ablegen; gelöschte Tage entstehen dabei nicht neu. */
export async function patchPeriodDayRows(epoch: string | undefined, dates: string[], patch: PeriodDayPatch, outbox: boolean): Promise<boolean> {
  const { tx, stale } = await writeTx(epoch, ["period_days"]);
  if (!stale) {
    const days = tx.objectStore("period_days");
    const ops: OutboxOp[] = [];
    for (const date of dates) {
      const old = await days.get(date);
      if (!old) continue;
      const row = { ...old, ...patch };
      await days.put(row);
      ops.push({ table: "period_days", op: "upsert", key: date, payload: row });
    }
    if (outbox) await queueOps(tx.objectStore("outbox"), ops);
  }
  await tx.done;
  return !stale;
}

export async function mergeNote(
  epoch: string | undefined,
  id: string,
  patch: Partial<Pick<LoveNote, "is_read" | "read_at" | "reacted">>,
  outbox: boolean,
): Promise<boolean> {
  const { tx, stale } = await writeTx(epoch, ["love_notes"]);
  if (!stale) {
    const notes = tx.objectStore("love_notes");
    const old = await notes.get(id);
    if (old) {
      const next = { ...old, ...patch };
      await notes.put(next);
      if (outbox) {
        await queueOps(tx.objectStore("outbox"), [
          { table: "love_notes", op: "upsert", key: id, payload: { id, is_read: next.is_read, read_at: next.read_at, reacted: next.reacted } },
        ]);
      }
    }
  }
  await tx.done;
  return !stale;
}

export async function putNote(note: LoveNote): Promise<void> {
  const db = await getDB();
  await db.put("love_notes", note);
}

export async function enqueue(op: OutboxOp): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["outbox"], "readwrite");
  await queueOps(tx.objectStore("outbox") as unknown as OutboxStore, [op]);
  await tx.done;
}

export async function readOutbox(): Promise<OutboxOp[]> {
  const db = await getDB();
  return db.getAll("outbox");
}
export async function removeFromOutbox(id: number): Promise<void> {
  const db = await getDB();
  await db.delete("outbox", id);
}

/** Ersetzt lokale Tabellen vollständig durch den Serverstand (nur wenn die Outbox leer ist). */
export async function replaceFromRemote(
  data: {
    profile: Profile | null;
    periodDays: PeriodDayRow[];
    dailyLogs: DailyLogRow[];
    notes: LoveNote[];
  },
  epoch?: string,
): Promise<boolean> {
  const db = await getDB();
  const tx = db.transaction(["kv", "period_days", "daily_logs", "love_notes"], "readwrite");
  // Während des Abgleichs wurde alles gelöscht: den Serverstand nicht zurückschreiben
  if ((await tx.objectStore("kv").get(EPOCH)) !== epoch) {
    await tx.done;
    return false;
  }
  await tx.objectStore("period_days").clear();
  await tx.objectStore("daily_logs").clear();
  for (const r of data.periodDays) await tx.objectStore("period_days").put(r);
  for (const r of data.dailyLogs) await tx.objectStore("daily_logs").put(r);
  // Zettel: lokale Lese-/Reaktionsmarken nicht verlieren, falls der Server sie noch nicht kennt
  const local = new Map((await tx.objectStore("love_notes").getAll()).map((n) => [n.id, n]));
  await tx.objectStore("love_notes").clear();
  for (const n of data.notes) {
    const l = local.get(n.id);
    await tx.objectStore("love_notes").put(
      l
        ? {
            ...n,
            is_read: l.is_read || n.is_read,
            read_at: n.read_at ?? l.read_at,
            reacted: Boolean(l.reacted || n.reacted),
          }
        : n,
    );
  }
  if (data.profile) await tx.objectStore("kv").put(data.profile, "profile");
  await tx.done;
  return true;
}

export async function getKV<T>(key: string): Promise<T | undefined> {
  const db = await getDB();
  return (await db.get("kv", key)) as T | undefined;
}
export async function setKV(key: string, value: unknown): Promise<void> {
  const db = await getDB();
  await db.put("kv", value, key);
}

/**
 * Sicherung einspielen: Periodentage & Tageseinträge vollständig ersetzen (Profil optional). Mit Outbox
 * wird die Cloud angeglichen: Entferntes löschen, alles Enthaltene hochladen, alles in einer Transaktion.
 */
export async function replaceLocalData(
  data: { profile: Profile | null; periodDays: PeriodDayRow[]; dailyLogs: DailyLogRow[] },
  epoch: string | undefined,
  outbox = false,
): Promise<boolean> {
  const { tx, stale } = await writeTx(epoch, ["period_days", "daily_logs"]);
  if (!stale) {
    const days = tx.objectStore("period_days");
    const logs = tx.objectStore("daily_logs");
    const ops: OutboxOp[] = [];
    if (outbox) {
      for (const d of await days.getAll()) ops.push({ table: "period_days", op: "delete", key: d.date });
      for (const l of await logs.getAll()) ops.push({ table: "daily_logs", op: "delete", key: l.date });
    }
    await days.clear();
    await logs.clear();
    for (const r of data.periodDays) {
      await days.put(r);
      ops.push({ table: "period_days", op: "upsert", key: r.date, payload: r });
    }
    for (const r of data.dailyLogs) {
      await logs.put(r);
      ops.push({ table: "daily_logs", op: "upsert", key: r.date, payload: r });
    }
    if (data.profile) {
      // Ältere Sicherungen kennen keine Sprache: dann bleibt die aktuelle
      const language = ((await tx.objectStore("kv").get("profile")) as Profile | undefined)?.language;
      const profile = { ...(language ? { language } : {}), ...data.profile };
      await tx.objectStore("kv").put(profile, "profile");
      ops.push({ table: "profile", op: "upsert", key: "profile", payload: profile });
    }
    if (outbox) await queueOps(tx.objectStore("outbox"), ops);
  }
  await tx.done;
  return !stale;
}

/** „Alle Daten löschen“: jede lokale Tabelle leeren und eine neue Datengeneration beginnen. */
export async function clearLocalData(): Promise<void> {
  const db = await getDB();
  const stores = ["period_days", "daily_logs", "love_notes", "outbox", "kv"] as const;
  const tx = db.transaction([...stores], "readwrite");
  for (const name of stores) await tx.objectStore(name).clear();
  await tx.objectStore("kv").put(uid(), EPOCH);
  await tx.done;
}
