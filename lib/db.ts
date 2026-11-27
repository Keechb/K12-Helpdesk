import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { seedDatabase } from "./seed";
import { getDataDir, isDemoMode } from "./env";

const DATA_DIR = getDataDir();
const DB_PATH = path.join(DATA_DIR, "campusdesk.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS districts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS buildings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  type TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  district_id TEXT NOT NULL REFERENCES districts(id),
  website_url TEXT
);

CREATE TABLE IF NOT EXISTS building_entrances (
  id TEXT PRIMARY KEY,
  building_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS building_locations (
  id TEXT PRIMARY KEY,
  building_id TEXT NOT NULL,
  room_number TEXT NOT NULL,
  alternate_name TEXT,
  floor TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (building_id, room_number)
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  title TEXT NOT NULL,
  building_id TEXT,
  district_id TEXT,
  phone TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#0e7a5f',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS user_buildings (
  user_id TEXT NOT NULL,
  building_id TEXT NOT NULL,
  PRIMARY KEY (user_id, building_id)
);

CREATE TABLE IF NOT EXISTS user_products (
  user_id TEXT NOT NULL,
  product TEXT NOT NULL,
  PRIMARY KEY (user_id, product)
);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  product TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#0e7a5f',
  location_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS team_members (
  team_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (team_id, user_id)
);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  asset_tag TEXT NOT NULL,
  device_type TEXT NOT NULL,
  building_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  number TEXT NOT NULL UNIQUE,
  product TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL,
  status TEXT NOT NULL,
  requester_id TEXT NOT NULL,
  building_id TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  device_name TEXT,
  device_tag TEXT,
  device_type TEXT,
  entrance_id TEXT,
  entrance_name TEXT,
  assigned_team_id TEXT,
  assigned_to_id TEXT,
  routing_rule_id TEXT,
  resolution TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  due_at TEXT,
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  number TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  event_type TEXT NOT NULL,
  building_id TEXT NOT NULL,
  location TEXT NOT NULL,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  status TEXT NOT NULL,
  requester_id TEXT NOT NULL,
  expected_attendance INTEGER NOT NULL DEFAULT 0,
  setup_notes TEXT NOT NULL DEFAULT '',
  assigned_team_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  decided_by TEXT,
  decided_at TEXT,
  decision_note TEXT
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  item_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  body TEXT NOT NULL,
  is_internal INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity (
  id TEXT PRIMARY KEY,
  item_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  actor_id TEXT,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS routing_rules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  product TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  active INTEGER NOT NULL DEFAULT 1,
  conditions TEXT NOT NULL,
  target_team_id TEXT NOT NULL,
  target_user_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ticket_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  product TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'MEDIUM',
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tickets_product ON tickets(product);
CREATE INDEX IF NOT EXISTS idx_tickets_building ON tickets(building_id);
CREATE INDEX IF NOT EXISTS idx_tickets_requester ON tickets(requester_id);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned ON tickets(assigned_to_id);
CREATE INDEX IF NOT EXISTS idx_events_building ON events(building_id);
CREATE INDEX IF NOT EXISTS idx_events_start ON events(start_at);
CREATE INDEX IF NOT EXISTS idx_comments_item ON comments(item_type, item_id);
CREATE INDEX IF NOT EXISTS idx_activity_item ON activity(item_type, item_id);
CREATE INDEX IF NOT EXISTS idx_entrances_building ON building_entrances(building_id);
CREATE INDEX IF NOT EXISTS idx_locations_building ON building_locations(building_id);
`;

type GlobalDb = typeof globalThis & { __campusdeskDb?: Database.Database };

function ensureColumn(db: Database.Database, table: string, column: string, definition: string) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!columns.some((entry) => entry.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function getDb(): Database.Database {
  const globalForDb = globalThis as GlobalDb;
  if (globalForDb.__campusdeskDb) return globalForDb.__campusdeskDb;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);

  ensureColumn(db, "buildings", "website_url", "TEXT");
  ensureColumn(db, "tickets", "entrance_id", "TEXT");
  ensureColumn(db, "tickets", "entrance_name", "TEXT");
  ensureColumn(db, "users", "onboarding_completed_at", "TEXT");

  // Staff directory links were removed from building management.
  const buildingColumns = db.prepare("PRAGMA table_info(buildings)").all() as { name: string }[];
  if (buildingColumns.some((column) => column.name === "directory_url")) {
    db.exec("ALTER TABLE buildings DROP COLUMN directory_url");
  }

  // Team leads were removed from the product. Drop the legacy column on existing demos
  // without touching team membership data.
  const teamMemberColumns = db.prepare("PRAGMA table_info(team_members)").all() as { name: string }[];
  if (teamMemberColumns.some((column) => column.name === "is_lead")) {
    db.exec("ALTER TABLE team_members DROP COLUMN is_lead");
  }

  const roleCount = db.prepare("SELECT COUNT(*) AS count FROM user_roles").get() as { count: number };
  if (roleCount.count === 0) {
    db.exec("INSERT OR IGNORE INTO user_roles (user_id, role) SELECT id, role FROM users");
  }

  const count = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (count.count === 0 && isDemoMode()) {
    seedDatabase(db);
  } else if (count.count === 0) {
    console.warn(
      "[campusdesk] No user accounts exist yet. Create the first administrator with `npm run admin:create`."
    );
  }

  globalForDb.__campusdeskDb = db;
  return db;
}

export function resetDatabase() {
  const globalForDb = globalThis as GlobalDb;
  globalForDb.__campusdeskDb?.close();
  globalForDb.__campusdeskDb = undefined;
  for (const suffix of ["", "-shm", "-wal"]) {
    const file = DB_PATH + suffix;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}
