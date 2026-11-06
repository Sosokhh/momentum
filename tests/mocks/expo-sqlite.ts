import * as fs from 'node:fs';

type Row = Record<string, string>;
const file = process.env.MOMENTUM_TEST_DB ?? '';
let state: { docs: Record<string, Row>; meta: Record<string, string> } = { docs: {}, meta: {} };
if (file && fs.existsSync(file)) state = JSON.parse(fs.readFileSync(file, 'utf8'));
const flush = () => file && fs.writeFileSync(file, JSON.stringify(state));
const norm = (sql: string) => sql.replace(/\s+/g, ' ').trim();

class FakeDb {
  execSync() {}
  withTransactionSync(fn: () => void) {
    fn();
  }
  runSync(sql: string, ...p: string[]) {
    const q = norm(sql);
    if (q.startsWith('INSERT OR IGNORE INTO meta')) state.meta[p[0]] ??= p[1];
    else if (q.startsWith('INSERT OR REPLACE INTO docs')) state.docs[`${p[0]}\u0000${p[1]}`] = { col: p[0], id: p[1], data: p[2] };
    else if (q === 'DELETE FROM docs WHERE col = ? AND id = ?') delete state.docs[`${p[0]}\u0000${p[1]}`];
    else if (q.startsWith('INSERT OR REPLACE INTO meta')) state.meta[p[0]] = p[1];
    else if (q === 'DELETE FROM docs') state.docs = {};
    else if (q === "DELETE FROM meta WHERE key != 'schemaVersion'") state.meta = { schemaVersion: state.meta.schemaVersion };
    else throw new Error(`FakeDb: unsupported SQL ${q}`);
    flush();
    return { changes: 1, lastInsertRowId: 0 };
  }
  getAllSync<T>(sql: string): T[] {
    if (norm(sql) !== 'SELECT col, id, data FROM docs') throw new Error(`FakeDb: unsupported ${sql}`);
    return Object.values(state.docs) as T[];
  }
  getFirstSync<T>(sql: string, key: string): T | null {
    if (norm(sql) !== 'SELECT value FROM meta WHERE key = ?') throw new Error(`FakeDb: unsupported ${sql}`);
    return key in state.meta ? ({ value: state.meta[key] } as T) : null;
  }
}

export function openDatabaseSync() {
  return new FakeDb();
}
