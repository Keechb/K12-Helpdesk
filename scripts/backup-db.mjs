#!/usr/bin/env node
/**
 * Create a consistent SQLite backup while CampusDesk is running.
 *
 * Usage:
 *   npm run db:backup
 *   npm run db:backup -- --output /path/to/backup.db
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const args = process.argv.slice(2);
let output = "";
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--output" || args[i] === "-o") {
    output = args[i + 1] || "";
    i += 1;
  } else if (args[i].startsWith("--output=")) {
    output = args[i].slice("--output=".length);
  }
}

const dataDir = path.resolve(
  process.env.CAMPUSDESK_DATA_DIR?.trim() || path.join(process.cwd(), "data")
);
const source = path.join(dataDir, "campusdesk.db");
if (!fs.existsSync(source)) {
  console.error(`Database not found at ${source}`);
  process.exit(1);
}

const backupsDir = path.join(dataDir, "backups");
fs.mkdirSync(backupsDir, { recursive: true });
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const destination = path.resolve(output || path.join(backupsDir, `campusdesk-${timestamp}.db`));
fs.mkdirSync(path.dirname(destination), { recursive: true });

const db = new Database(source, { readonly: true });
try {
  await db.backup(destination);
  console.log(destination);
} finally {
  db.close();
}
