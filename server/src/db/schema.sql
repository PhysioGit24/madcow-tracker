PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- Core exercise definitions. lift_type: 'main' lifts run the 5x5 program and
-- progress weekly; 'accessory' lifts are tracked but not programmed into A/B/C.
CREATE TABLE IF NOT EXISTS exercises (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  name                  TEXT    NOT NULL UNIQUE,
  category              TEXT    NOT NULL CHECK (category IN ('lower', 'upper')),
  lift_type             TEXT    NOT NULL DEFAULT 'main' CHECK (lift_type IN ('main', 'accessory')),
  current_working_weight REAL   NOT NULL DEFAULT 0,
  weekly_increment      REAL    NOT NULL
);

-- Seed the five Madcow barbell lifts (main) entered as a 5RM at onboarding.
INSERT OR IGNORE INTO exercises (name, category, lift_type, current_working_weight, weekly_increment) VALUES
  ('Squat',          'lower', 'main', 0, 5.0),
  ('Bench Press',    'upper', 'main', 0, 2.5),
  ('Barbell Row',    'upper', 'main', 0, 2.5),
  ('Overhead Press', 'upper', 'main', 0, 2.5),
  ('Deadlift',       'lower', 'main', 0, 5.0);

-- Migrate legacy accessory names to the current programme's names. These run on
-- every boot and are no-ops once applied (so existing weights are preserved).
-- Must run BEFORE the INSERT OR IGNORE below to avoid duplicate rows.
UPDATE exercises SET name = 'Pull-ups'                WHERE name = 'Pull Up';
UPDATE exercises SET name = 'Weighted Dips'           WHERE name = 'Dips';
UPDATE exercises SET name = 'Barbell Curls'           WHERE name = 'Biceps Curls';
UPDATE exercises SET name = 'Dumbbell Lateral Raises' WHERE name = 'DB Lateral Raises';
UPDATE exercises SET name = 'Farmer''s Walks'         WHERE name = 'Farmers Carry';

-- Accessory lifts. The LOAD lives here (current_working_weight, editable by the
-- user); the per-day sets/reps schedule lives in engines/accessories.js.
INSERT OR IGNORE INTO exercises (name, category, lift_type, current_working_weight, weekly_increment) VALUES
  ('Weighted Hyperextensions', 'lower', 'accessory', 0, 2.5),
  ('Sit-ups',                  'lower', 'accessory', 0, 2.5),
  ('Plank',                    'lower', 'accessory', 0, 2.5),
  ('Weighted Dips',            'upper', 'accessory', 0, 2.5),
  ('Barbell Curls',            'upper', 'accessory', 0, 2.5),
  ('Dumbbell Lateral Raises',  'upper', 'accessory', 0, 2.5),
  ('Pull-ups',                 'upper', 'accessory', 0, 2.5),
  ('Y-T-W Postural Circuit',   'upper', 'accessory', 0, 2.5),
  ('Farmer''s Walks',          'lower', 'accessory', 0, 2.5);

-- A single training day (Mon/Wed/Fri maps to day_type A/B/C).
CREATE TABLE IF NOT EXISTS workout_sessions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  scheduled_date TEXT    NOT NULL,
  day_type       TEXT    NOT NULL CHECK (day_type IN ('A', 'B', 'C')),
  completed_at   TEXT,
  notes          TEXT
);

-- Individual sets within a session.
CREATE TABLE IF NOT EXISTS workout_sets (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id    INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  exercise_id   INTEGER NOT NULL REFERENCES exercises(id),
  set_number    INTEGER NOT NULL,
  set_type      TEXT    NOT NULL CHECK (set_type IN ('warmup', 'working')),
  target_weight REAL    NOT NULL,
  target_reps   INTEGER NOT NULL,
  actual_reps   INTEGER,
  completed     INTEGER NOT NULL DEFAULT 0
);

-- A logged meal: a named grouping (breakfast/lunch/dinner/snack) of food items.
-- raw_input preserves the original natural-language text for audit/replay.
CREATE TABLE IF NOT EXISTS meals (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  logged_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  meal_type  TEXT    NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  raw_input  TEXT    NOT NULL
);

-- Individual food items within a meal: type + quantity/unit, macros, and the
-- core micronutrient set (fiber, sugars, saturated fat, sodium, cholesterol, potassium).
CREATE TABLE IF NOT EXISTS food_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  meal_id       INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  food_name     TEXT    NOT NULL,
  quantity      REAL,
  unit          TEXT,
  calories      REAL    NOT NULL DEFAULT 0,
  protein       REAL    NOT NULL DEFAULT 0,
  carbs         REAL    NOT NULL DEFAULT 0,
  fats          REAL    NOT NULL DEFAULT 0,
  fiber         REAL    NOT NULL DEFAULT 0,
  sugars        REAL    NOT NULL DEFAULT 0,
  saturated_fat REAL    NOT NULL DEFAULT 0,
  sodium        REAL    NOT NULL DEFAULT 0,
  cholesterol   REAL    NOT NULL DEFAULT 0,
  potassium     REAL    NOT NULL DEFAULT 0
);

-- Daily macro targets (one row per calendar day).
CREATE TABLE IF NOT EXISTS daily_targets (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  effective_date TEXT    NOT NULL UNIQUE,
  calories       REAL    NOT NULL,
  protein        REAL    NOT NULL,
  carbs          REAL    NOT NULL,
  fats           REAL    NOT NULL
);

-- Body weight log for the Progress graph overlay.
CREATE TABLE IF NOT EXISTS body_weight_logs (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  logged_at TEXT NOT NULL DEFAULT (datetime('now')),
  weight_kg REAL NOT NULL
);
