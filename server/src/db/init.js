import Database from 'better-sqlite3'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, '../../../madcow.db')
const SCHEMA_PATH = join(__dirname, 'schema.sql')

let db

export function getDb() {
  if (!db) throw new Error('Database not initialised. Call initDb() first.')
  return db
}

// Apply the schema (tables + seed data) to any better-sqlite3 handle.
// Used by initDb() for the file DB and by tests for in-memory DBs.
export function applySchema(database) {
  const schema = readFileSync(SCHEMA_PATH, 'utf8')
  database.exec(schema)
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
