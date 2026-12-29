/**
 * Kleiner Nachbau von `idb` im Arbeitsspeicher, nur mit dem, was `src/lib/db.ts` nutzt.
 * Alle „Tabs“ teilen sich dieselben Daten; Transaktionen laufen nacheinander wie in IndexedDB.
 */
type Key = string | number;

const keyPaths: Record<string, string | undefined> = { period_days: "date", daily_logs: "date", love_notes: "id", outbox: "id" };
const stores = new Map<string, Map<Key, unknown>>();
let auto = 0;
const store = (name: string) => stores.get(name) ?? (stores.set(name, new Map()), stores.get(name)!);
const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));

export function resetFakeDB() {
  stores.clear();
  auto = 0;
}

function objectStore(name: string) {
  const data = store(name);
  const keyOf = (value: unknown, key?: Key) => key ?? ((value as Record<string, Key>)[keyPaths[name]!] as Key);
  return {
    get: async (key: Key) => clone(data.get(key)),
    getAll: async () => [...data.values()].map(clone),
    put: async (value: unknown, key?: Key) => void data.set(keyOf(value, key), clone(value)),
    add: async (value: unknown) => {
      const id = ++auto;
      data.set(id, { ...(value as object), id });
    },
    delete: async (key: Key) => void data.delete(key),
    clear: async () => data.clear(),
    openCursor: async () => {
      const keys = [...data.keys()];
      const at = (i: number): unknown =>
        i >= keys.length
          ? null
          : { value: clone(data.get(keys[i])), delete: async () => void data.delete(keys[i]), continue: async () => at(i + 1) };
      return at(0);
    },
  };
}

let queue: Promise<unknown> = Promise.resolve();

export async function openDB() {
  return {
    get: async (name: string, key: Key) => objectStore(name).get(key),
    getAll: async (name: string) => objectStore(name).getAll(),
    put: async (name: string, value: unknown, key?: Key) => objectStore(name).put(value, key),
    delete: async (name: string, key: Key) => objectStore(name).delete(key),
    transaction: (names: string | string[]) => {
      // Die nächste Transaktion beginnt erst, wenn diese `done` gemeldet hat
      let release = () => {};
      const before = queue;
      queue = new Promise<void>((r) => (release = r));
      const wait = <T extends object>(s: T): T =>
        Object.fromEntries(Object.entries(s).map(([k, f]) => [k, async (...a: unknown[]) => (await before, (f as (...x: unknown[]) => unknown)(...a))])) as T;
      const first = Array.isArray(names) ? names[0] : names;
      return {
        objectStore: (n: string) => wait(objectStore(n)),
        store: wait(objectStore(first)),
        get done() {
          return before.then(release);
        },
      };
    },
  };
}
