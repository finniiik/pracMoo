PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS action_log;
DROP TABLE IF EXISTS pet_state;
DROP TABLE IF EXISTS pet;
DROP TABLE IF EXISTS action_type;
DROP TABLE IF EXISTS user;

CREATE TABLE user (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nickname    TEXT    NOT NULL UNIQUE,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE pet (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL UNIQUE,
    name        TEXT    NOT NULL DEFAULT 'Муми-тролль',
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE action_type (
    code             TEXT PRIMARY KEY,
    title            TEXT NOT NULL,
    delta_health     INTEGER NOT NULL,
    delta_happiness  INTEGER NOT NULL,
    delta_hunger     INTEGER NOT NULL,
    delta_energy     INTEGER NOT NULL
);

CREATE TABLE pet_state (
    pet_id      INTEGER PRIMARY KEY,
    health      INTEGER NOT NULL CHECK (health    BETWEEN 0 AND 100),
    happiness   INTEGER NOT NULL CHECK (happiness BETWEEN 0 AND 100),
    hunger      INTEGER NOT NULL CHECK (hunger    BETWEEN 0 AND 100),
    energy      INTEGER NOT NULL DEFAULT 100 CHECK (energy BETWEEN 0 AND 100),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (pet_id) REFERENCES pet(id) ON DELETE CASCADE
);

CREATE TABLE action_log (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    pet_id          INTEGER NOT NULL,
    action_code     TEXT    NOT NULL,
    state_health    INTEGER NOT NULL,
    state_happiness INTEGER NOT NULL,
    state_hunger    INTEGER NOT NULL,
    state_energy    INTEGER NOT NULL,
    at              TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (pet_id)      REFERENCES pet(id)            ON DELETE CASCADE,
    FOREIGN KEY (action_code) REFERENCES action_type(code)
);

CREATE INDEX idx_action_log_pet_at ON action_log(pet_id, at DESC);
CREATE INDEX idx_pet_user          ON pet(user_id);
