import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbDir = path.resolve(__dirname, '../data');
fs.mkdirSync(dbDir, { recursive: true });
const dbFile = path.join(dbDir, 'moomin.sqlite3');

export const db = new Database(dbFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS user (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname    TEXT NOT NULL UNIQUE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pet (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL UNIQUE,
  name        TEXT    NOT NULL DEFAULT 'Муми-тролль',
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS action_type (
  code            TEXT PRIMARY KEY,
  title           TEXT NOT NULL,
  delta_health    INTEGER NOT NULL,
  delta_happiness INTEGER NOT NULL,
  delta_hunger    INTEGER NOT NULL,
  delta_energy    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pet_state (
  pet_id      INTEGER PRIMARY KEY,
  health      INTEGER NOT NULL CHECK (health    BETWEEN 0 AND 100),
  happiness   INTEGER NOT NULL CHECK (happiness BETWEEN 0 AND 100),
  hunger      INTEGER NOT NULL CHECK (hunger    BETWEEN 0 AND 100),
  energy      INTEGER NOT NULL DEFAULT 100 CHECK (energy BETWEEN 0 AND 100),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pet_id) REFERENCES pet(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS action_log (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  pet_id          INTEGER NOT NULL,
  action_code     TEXT    NOT NULL,
  state_health    INTEGER NOT NULL,
  state_happiness INTEGER NOT NULL,
  state_hunger    INTEGER NOT NULL,
  state_energy    INTEGER NOT NULL DEFAULT 100,
  at              TEXT    NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pet_id)      REFERENCES pet(id)          ON DELETE CASCADE,
  FOREIGN KEY (action_code) REFERENCES action_type(code)
);

CREATE INDEX IF NOT EXISTS idx_action_log_pet_at ON action_log(pet_id, at DESC);
`);

const upsertAction = db.prepare(`
  INSERT INTO action_type (code, title, delta_health, delta_happiness, delta_hunger, delta_energy)
  VALUES (@code, @title, @h, @hp, @hu, @en)
  ON CONFLICT(code) DO UPDATE SET
    title=excluded.title,
    delta_health=excluded.delta_health,
    delta_happiness=excluded.delta_happiness,
    delta_hunger=excluded.delta_hunger,
    delta_energy=excluded.delta_energy
`);
const seed = [
  { code: 'feed', title: 'Кормить',    h:  +5, hp:  +2, hu: -25, en:  +5 },
  { code: 'pet',  title: 'Погладить',  h:  +2, hp: +15, hu:   0, en:  +2 },
  { code: 'play', title: 'Играть',     h:  +3, hp: +20, hu: +10, en: -15 },
];
const tx = db.transaction((rows) => { for (const r of rows) upsertAction.run(r); });
tx(seed);

const legacyJson = path.join(dbDir, 'db.json');
try {
  if (fs.existsSync(legacyJson)) {
    const raw = JSON.parse(fs.readFileSync(legacyJson, 'utf8'));
    if (raw?.pet && db.prepare('SELECT COUNT(*) c FROM user').get().c === 0) {
      const u = db.prepare('INSERT INTO user (nickname) VALUES (?)').run('legacy');
      const p = db.prepare('INSERT INTO pet (user_id, name) VALUES (?, ?)')
        .run(u.lastInsertRowid, raw.pet.name || 'Муми-тролль');
      db.prepare(`INSERT INTO pet_state (pet_id, health, happiness, hunger, energy, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?)`)
        .run(p.lastInsertRowid,
             clamp(raw.pet.health ?? 100),
             clamp(raw.pet.happiness ?? 100),
             clamp(raw.pet.hunger ?? 0),
             100,
             raw.pet.updatedAt || new Date().toISOString());
    }
    fs.renameSync(legacyJson, legacyJson + '.migrated');
    console.log('[db] Мигрированы данные из legacy db.json');
  }
} catch (e) {
  console.warn('[db] Миграция из db.json пропущена:', e.message);
}

function clamp(v) { return Math.max(0, Math.min(100, Math.round(Number(v) || 0))); }

export { clamp };
