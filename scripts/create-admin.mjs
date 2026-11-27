#!/usr/bin/env node
/**
 * Create the first CampusDesk system administrator.
 *
 * Usage:
 *   npm run admin:create -- --email you@school.org
 *   npm run admin:create -- --check
 *
 * Environment variables:
 *   ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD,
 *   DISTRICT_NAME, BUILDING_NAME, BUILDING_CODE
 *   CAMPUSDESK_DATA_DIR
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";

const args = process.argv.slice(2);
const options = {};
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === "--check") {
    options.check = true;
  } else if (arg.startsWith("--")) {
    const [key, inline] = arg.slice(2).split("=");
    if (inline !== undefined) {
      options[key] = inline;
    } else {
      options[key] = args[i + 1];
      i += 1;
    }
  }
}

if (options.help || options.h) {
  console.log(`CampusDesk first administrator

Usage:
  npm run admin:create -- --email you@school.org
  npm run admin:create -- --check

Options:
  --email <email>         Administrator email (or ADMIN_EMAIL)
  --name <name>           Display name (or ADMIN_NAME)
  --district <name>       District name for a new database (or DISTRICT_NAME)
  --building <name>       First building (or BUILDING_NAME)
  --building-code <code>  Short code such as DO (or BUILDING_CODE)
  --check                 Print the number of user accounts
`);
  process.exit(0);
}

const dataDir = path.resolve(
  process.env.CAMPUSDESK_DATA_DIR?.trim() || path.join(process.cwd(), "data")
);
const dbPath = path.join(dataDir, "campusdesk.db");
fs.mkdirSync(dataDir, { recursive: true });

if (options.check) {
  if (!fs.existsSync(dbPath)) {
    console.log("0");
    process.exit(0);
  }
  const db = new Database(dbPath, { readonly: true });
  const row = db.prepare("SELECT COUNT(*) AS count FROM users").get();
  console.log(String(row?.count ?? 0));
  db.close();
  process.exit(0);
}

if (!fs.existsSync(dbPath)) {
  console.error("Database not found. Start CampusDesk once, then run this command again.");
  process.exit(1);
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const original = rl._writeToOutput.bind(rl);
    rl._writeToOutput = (text) => {
      if (text.includes(question)) original(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_roles (
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      PRIMARY KEY (user_id, role)
    );
  `);

  const existingUsers = db.prepare("SELECT COUNT(*) AS count FROM users").get()?.count ?? 0;
  let email = options.email || process.env.ADMIN_EMAIL?.trim();
  if (!email) {
    if (!process.stdin.isTTY) {
      console.error("Provide --email or ADMIN_EMAIL when running non-interactively.");
      process.exit(1);
    }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    email = await new Promise((resolve) => rl.question("Administrator email: ", resolve));
    rl.close();
  }
  email = String(email).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error("Enter a valid email address.");
    process.exit(1);
  }
  if (db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(email)) {
    console.error(`An account already exists for ${email}.`);
    process.exit(1);
  }

  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    if (!process.stdin.isTTY) {
      console.error("Provide ADMIN_PASSWORD when running non-interactively.");
      process.exit(1);
    }
    password = await askHidden("Password: ");
    const confirmation = await askHidden("Confirm password: ");
    if (password !== confirmation) {
      console.error("Passwords do not match.");
      process.exit(1);
    }
  }
  if (String(password).length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }

  const now = new Date().toISOString();
  const districtName = options.district || process.env.DISTRICT_NAME?.trim() || "Your School District";
  const buildingName = options.building || process.env.BUILDING_NAME?.trim() || "District Office";
  const buildingCode = (options["building-code"] || process.env.BUILDING_CODE?.trim() || "DO").toUpperCase();

  let district = db.prepare("SELECT id FROM districts ORDER BY rowid LIMIT 1").get();
  if (!district) {
    district = { id: crypto.randomUUID() };
    db.prepare("INSERT INTO districts (id, name) VALUES (?, ?)").run(district.id, districtName);
  }

  let building = db.prepare("SELECT id FROM buildings ORDER BY rowid LIMIT 1").get();
  if (!building) {
    building = { id: crypto.randomUUID() };
    db.prepare(
      "INSERT INTO buildings (id, name, code, type, address, phone, district_id) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(building.id, buildingName, buildingCode, "Administration", "", "", district.id);
  }

  const name = options.name || process.env.ADMIN_NAME?.trim() || "System Administrator";
  const userId = crypto.randomUUID();
  const color = "#0e7a5f";
  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, title, building_id, district_id, phone, avatar_color, active, created_at)
     VALUES (?, ?, ?, ?, 'SYSTEM_ADMIN', ?, ?, ?, '', ?, 1, ?)`
  ).run(
    userId, name, email, bcrypt.hashSync(String(password), 10), "System Administrator",
    building.id, district.id, color, now
  );
  db.prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, 'SYSTEM_ADMIN')").run(userId);

  console.log(existingUsers ? "System administrator created." : "First system administrator created.");
  console.log(`Email: ${email}`);
  db.close();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
