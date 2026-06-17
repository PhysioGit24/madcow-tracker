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

-- Accessories used to live here as 'accessory' rows; they now have their own
-- fully-relational table (see `accessories` below). Drop any legacy accessory
-- rows so the exercises table holds only the five programmed main lifts. This is
-- a no-op once applied and preserves all main-lift working weights.
DELETE FROM exercises WHERE lift_type = 'accessory';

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

-- Accessory exercises, fully relational (replacing the old hardcoded schedule).
-- day_type assigns each accessory to a training day. tracking_type drives how the
-- UI renders/edits the target: Weighted_* progress by load (weight editable,
-- target fixed by the programme); BW_Reps/BW_Time progress by reps/hold (target
-- editable). `target` is TEXT to hold values like 'Max', '60s', '30m', or '8'.
CREATE TABLE IF NOT EXISTS accessories (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  day_type      TEXT    NOT NULL CHECK (day_type IN ('A', 'B', 'C')),
  name          TEXT    NOT NULL UNIQUE,
  tracking_type TEXT    NOT NULL CHECK (tracking_type IN ('Weighted_Reps', 'BW_Reps', 'BW_Time', 'Weighted_Distance')),
  sets          INTEGER NOT NULL,
  target        TEXT    NOT NULL,           -- editable for BW_Reps/BW_Time
  weight        REAL    NOT NULL DEFAULT 0, -- editable load in kg (every accessory has one)
  sort_order    INTEGER NOT NULL
);

-- Seed the accessory roster. Day_ID 1/2/3 maps to day_type A/B/C, so Pull-ups
-- (Day_ID 2) land strictly on Day B. INSERT OR IGNORE keys on the unique name.
INSERT OR IGNORE INTO accessories (day_type, name, tracking_type, sets, target, weight, sort_order) VALUES
  ('A', 'Weighted Dips',             'Weighted_Reps',     3, '8',   0, 1),
  ('A', 'Barbell Curls',             'Weighted_Reps',     3, '8',   0, 2),
  ('A', 'DB Lateral Raises',         'Weighted_Reps',     3, '12',  0, 3),
  ('B', 'Bodyweight Pull-ups',       'BW_Reps',           3, 'Max', 0, 1),
  ('B', 'Y-T-W Postural Circuit',    'Weighted_Reps',     3, '10',  0, 2),
  ('B', 'Farmer''s Walks',           'Weighted_Distance', 3, '30m', 0, 3),
  ('C', 'Weighted Hyperextensions',  'Weighted_Reps',     2, '10',  0, 1),
  ('C', 'Weighted Sit-ups',          'BW_Reps',           4, '10',  0, 2),
  ('C', 'Plank',                     'BW_Time',           3, '60s', 0, 3);

-- The daily nutrition timeline: a fixed, ordered set of time-blocks the user
-- works through every day (meals, the workout slot, supplement stacks). The
-- definitions are seeded here; whether a block has been ticked on a given day
-- lives in timeline_completions, so the checklist resets automatically each day.
CREATE TABLE IF NOT EXISTS nutrition_timeline (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  time_block            TEXT    NOT NULL UNIQUE, -- "HH:MM"; also the natural sort key
  event_type            TEXT    NOT NULL CHECK (event_type IN ('Meal', 'Snack', 'Workout', 'Supps')),
  primary_action        TEXT    NOT NULL,
  meal_prep_ingredients TEXT,                    -- exact food-scale measurements for the block
  calories              INTEGER NOT NULL DEFAULT 0, -- pre-calculated, static macros per block
  protein_g             INTEGER NOT NULL DEFAULT 0,
  carbs_g               INTEGER NOT NULL DEFAULT 0,
  fats_g                INTEGER NOT NULL DEFAULT 0,
  key_micros            TEXT,                    -- prominent micronutrient note for the card
  push_trigger          TEXT                     -- optional reminder copy; NULL when none
);

-- Seed the timeline with a made-up example plan. INSERT OR IGNORE keys on the
-- unique time_block, so this is a no-op after the first boot.
INSERT OR IGNORE INTO nutrition_timeline
  (time_block, event_type, primary_action, meal_prep_ingredients, calories, protein_g, carbs_g, fats_g, key_micros, push_trigger) VALUES
  ('08:00', 'Meal', 'Breakfast', '60g Muesli, 200g Greek Yoghurt, 1 Banana, 150ml Water', 480, 28, 72, 9, 'Calcium & Potassium', 'Start the day with a glass of water'),
  ('12:30', 'Meal', 'Lunch', '150g Tofu, 200g Cooked Noodles, 100g Broccoli', 560, 32, 70, 16, 'Iron & Vitamin C', 'Time for lunch'),
  ('16:00', 'Snack', 'Afternoon Snack', '1 Apple', 95, 0, 25, 0, 'Fibre', 'Grab a snack'),
  ('18:00', 'Workout', 'Madcow 5x5 Training', '500ml Water', 0, 0, 0, 0, 'Hydration', NULL),
  ('20:00', 'Meal', 'Dinner', '150g Salmon, 250g Potatoes, 100g Green Beans, 10g Butter', 640, 40, 52, 28, 'Vitamin D', 'Time for dinner'),
  ('22:00', 'Supps', 'Example Supplement', '1x Multivitamin', 0, 0, 0, 0, 'Example entry', 'Take with water');

-- Refresh static macros, ingredients + actions on every boot. Idempotent: a
-- no-op on a freshly-seeded DB, and the path that backfills a DB first seeded
-- before these columns existed (the columns are added in init.js beforehand).
UPDATE nutrition_timeline SET primary_action = 'Breakfast', meal_prep_ingredients = '60g Muesli, 200g Greek Yoghurt, 1 Banana, 150ml Water', calories = 480, protein_g = 28, carbs_g = 72, fats_g = 9, key_micros = 'Calcium & Potassium' WHERE time_block = '08:00';
UPDATE nutrition_timeline SET primary_action = 'Lunch', meal_prep_ingredients = '150g Tofu, 200g Cooked Noodles, 100g Broccoli', calories = 560, protein_g = 32, carbs_g = 70, fats_g = 16, key_micros = 'Iron & Vitamin C' WHERE time_block = '12:30';
UPDATE nutrition_timeline SET primary_action = 'Afternoon Snack', meal_prep_ingredients = '1 Apple', calories = 95, protein_g = 0, carbs_g = 25, fats_g = 0, key_micros = 'Fibre' WHERE time_block = '16:00';
UPDATE nutrition_timeline SET primary_action = 'Madcow 5x5 Training', meal_prep_ingredients = '500ml Water', calories = 0, protein_g = 0, carbs_g = 0, fats_g = 0, key_micros = 'Hydration' WHERE time_block = '18:00';
UPDATE nutrition_timeline SET primary_action = 'Dinner', meal_prep_ingredients = '150g Salmon, 250g Potatoes, 100g Green Beans, 10g Butter', calories = 640, protein_g = 40, carbs_g = 52, fats_g = 28, key_micros = 'Vitamin D' WHERE time_block = '20:00';
UPDATE nutrition_timeline SET primary_action = 'Example Supplement', meal_prep_ingredients = '1x Multivitamin', calories = 0, protein_g = 0, carbs_g = 0, fats_g = 0, key_micros = 'Example entry' WHERE time_block = '22:00';

-- Per-day completion of a timeline block. A row exists if and only if that block
-- was ticked on that date, so simply querying "today" yields a fresh, unchecked
-- list each calendar day (the midnight reset). UNIQUE makes toggling idempotent.
CREATE TABLE IF NOT EXISTS timeline_completions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  block_id       INTEGER NOT NULL REFERENCES nutrition_timeline(id) ON DELETE CASCADE,
  completed_date TEXT    NOT NULL,           -- YYYY-MM-DD (local calendar day)
  multiplier     REAL    NOT NULL DEFAULT 1, -- deprecated: superseded by per-ingredient amounts
  completed_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (block_id, completed_date)
);

-- The structured recipe for the macro-bearing meals: one row per ingredient with
-- its base amount and its (normalized) macro contribution. Seeded in JS by
-- engines/ingredients.js#seedTimelineIngredients so the rows sum exactly to each
-- meal's pre-calculated totals. Macros are REAL (unrounded) to keep those sums exact.
CREATE TABLE IF NOT EXISTS timeline_ingredients (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  block_id   INTEGER NOT NULL REFERENCES nutrition_timeline(id) ON DELETE CASCADE,
  name       TEXT    NOT NULL,
  base_qty   REAL    NOT NULL,           -- planned amount (in `unit`)
  unit       TEXT    NOT NULL DEFAULT '',
  calories   REAL    NOT NULL DEFAULT 0,
  protein_g  REAL    NOT NULL DEFAULT 0,
  carbs_g    REAL    NOT NULL DEFAULT 0,
  fats_g     REAL    NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL,
  UNIQUE (block_id, name)
);

-- Per-day "actual amount eaten" override for an ingredient. A row exists only when
-- an ingredient was changed that day, so amounts reset each calendar day (the
-- midnight reset), exactly like timeline_completions.
CREATE TABLE IF NOT EXISTS timeline_ingredient_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  ingredient_id INTEGER NOT NULL REFERENCES timeline_ingredients(id) ON DELETE CASCADE,
  log_date      TEXT    NOT NULL,         -- YYYY-MM-DD (local calendar day)
  actual_qty    REAL    NOT NULL,
  UNIQUE (ingredient_id, log_date)
);
