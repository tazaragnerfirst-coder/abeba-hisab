// The web version of the database: SQLite running in the page (sql.js), kept in the browser's IndexedDB.
// It offers the few calls of expo-sqlite that the app uses; metro.config.js points "expo-sqlite" here on the web.
// @ts-expect-error the inline build has no types
import initSqlJs from 'sql.js/dist/sql-wasm-inline.js';

type Params = (string | number | null)[];
let SQL: any;
let raw: any;
let timer: ReturnType<typeof setTimeout> | undefined;
const STORE = 'abeba-web';

// One connection for the whole page. If the browser's store hangs (it sometimes does on iPhone Safari), the page starts without it
// after 3 seconds and fills itself from the cloud; the stored copy is then left alone so nothing good is overwritten.
let conn: Promise<IDBDatabase> | undefined;
let storeOk = true;
const idb = (): Promise<IDBDatabase> => (conn ??= new Promise((ok, fail) => {
  const r = indexedDB.open(STORE, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); conn = undefined; }; ok(r.result); };
  r.onerror = () => fail(r.error);
  r.onblocked = () => fail(new Error('blocked'));
})).catch((e) => { conn = undefined; throw e; });
const load = async (name: string): Promise<Uint8Array | undefined> => {
  const read = (async () => {
    const d = await idb();
    return await new Promise<Uint8Array | undefined>((ok) => { const g = d.transaction('files').objectStore('files').get(name); g.onsuccess = () => ok(g.result); g.onerror = () => ok(undefined); });
  })();
  const gaveUp = new Promise<'late'>((ok) => setTimeout(() => ok('late'), 3000));
  try {
    const got = await Promise.race([read, gaveUp]);
    if (got === 'late') { storeOk = false; return undefined; }
    return got;
  } catch { storeOk = false; return undefined; }
};
const save = (name: string) => {
  if (!storeOk) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try { const d = await idb(); d.transaction('files', 'readwrite').objectStore('files').put(raw.export(), name); } catch { /* the cloud still has everything */ }
  }, 800);
};

class Database {
  constructor(private name: string) {}
  execSync(sql: string) { raw.exec(sql); save(this.name); }
  runSync(sql: string, ...params: Params) { raw.run(sql, params); save(this.name); }
  getAllSync<T>(sql: string, ...params: Params): T[] {
    const st = raw.prepare(sql);
    try { st.bind(params); const out: T[] = []; while (st.step()) out.push(st.getAsObject() as T); return out; } finally { st.free(); }
  }
  getFirstSync<T>(sql: string, ...params: Params): T | null {
    const st = raw.prepare(sql);
    try { st.bind(params); return st.step() ? (st.getAsObject() as T) : null; } finally { st.free(); }
  }
  withTransactionSync(fn: () => void) {
    raw.exec('BEGIN');
    try { fn(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; }
    save(this.name);
  }
}

/** Loads the engine and the saved data; wait for this before the app starts. */
export async function openDatabaseAsync(name: string) {
  SQL = await initSqlJs();
  raw = new SQL.Database(await load(name));
  return new Database(name);
}
export const openDatabaseSync = (name: string) => new Database(name);
