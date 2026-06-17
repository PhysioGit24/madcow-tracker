import Database from 'better-sqlite3'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { seedTimelineIngredients } from '../engines/ingredients.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, '../../../madcow.db')
const SCHEMA_PATH = join(__dirname, 'schema.sql')

let db

export function getDb() {
  if (!db) throw new Error('Database not initialised. Call initDb() first.')
  return db
}

// Columns added to a table after it first shipped. On an existing on-disk DB the
// table already exists without them, so we ALTER them in before schema.sql runs
// (its idempotent UPDATEs reference these columns). No-op on a fresh DB, where
// the table doesn't exist yet and CREATE TABLE includes the columns.
const COLUMN_ADDITIONS = {
  nutrition_timeline: {
    meal_prep_ingredients: 'meal_prep_ingredients TEXT',
    calories: 'calories INTEGER NOT NULL DEFAULT 0',
    protein_g: 'protein_g INTEGER NOT NULL DEFAULT 0',
    carbs_g: 'carbs_g INTEGER NOT NULL DEFAULT 0',
    fats_g: 'fats_g INTEGER NOT NULL DEFAULT 0',
    key_micros: 'key_micros TEXT',
  },
  timeline_completions: {
    multiplier: 'multiplier REAL NOT NULL DEFAULT 1',
  },
}

function migrateColumns(database) {
  for (const [table, cols] of Object.entries(COLUMN_ADDITIONS)) {
    const info = database.prepare(`PRAGMA table_info(${table})`).all()
    if (info.length === 0) continue // table not created yet; CREATE TABLE covers it
    const existing = new Set(info.map((c) => c.name))
    for (const [name, ddl] of Object.entries(cols)) {
      if (!existing.has(name)) database.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`)
    }
  }
}

// Apply the schema (tables + seed data) to any better-sqlite3 handle.
// Used by initDb() for the file DB and by tests for in-memory DBs.
export function applySchema(database) {
  const schema = readFileSync(SCHEMA_PATH, 'utf8')
  migrateColumns(database)
  database.exec(schema)
  seedTimelineIngredients(database) // structured ingredients (sums pinned to meal totals)
  return database
}

// Open (or reuse) the on-disk database used by the running server.
export function initDb() {
  db = new Database(DB_PATH)
  applySchema(db)
  console.log('Database ready:', DB_PATH)
  return db
}

// Create a throwaway in-memory database seeded from schema.sql. For tests only.
export function createMemoryDb() {
  return applySchema(new Database(':memory:'))
}
