"use server";

import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { setSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export type SetupState = { error?: string };

function value(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function completeSetupAction(_prev: SetupState, formData: FormData): Promise<SetupState> {
  const db = getDb();
  const existing = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (existing.count > 0) {
    return { error: "CampusDesk has already been set up. Sign in to continue." };
  }

  const adminName = value(formData, "adminName");
  const email = value(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const districtName = value(formData, "districtName");
  const buildingName = value(formData, "buildingName");
  const buildingCode = value(formData, "buildingCode").toUpperCase();
  const buildingType = value(formData, "buildingType") || "Elementary";
  const address = value(formData, "address");
  const phone = value(formData, "phone");

  if (!adminName) return { error: "Enter the administrator's full name." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid administrator email address." };
  if (password.length < 8) return { error: "Use a password with at least 8 characters." };
  if (password !== confirmPassword) return { error: "The administrator passwords do not match." };
  if (!districtName) return { error: "Give your district a name." };
  if (!buildingName) return { error: "Give your first building a name." };
  if (!buildingCode) return { error: "Add a short code for your first building." };

  if (db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(email)) {
    return { error: "An account already exists with that email." };
  }

  const districtId = crypto.randomUUID();
  const buildingId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const now = new Date().toISOString();

  db.transaction(() => {
    const recheck = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
    if (recheck.count > 0) throw new Error("already-set-up");

    db.prepare("INSERT INTO districts (id, name) VALUES (?, ?)").run(districtId, districtName);
    db.prepare(
      "INSERT INTO buildings (id, name, code, type, address, phone, district_id) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(buildingId, buildingName, buildingCode, buildingType, address, phone, districtId);
    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, title, building_id, district_id, phone, avatar_color, active, created_at)
       VALUES (?, ?, ?, ?, 'SYSTEM_ADMIN', 'System Administrator', ?, ?, ?, '#0e7a5f', 1, ?)`
    ).run(userId, adminName, email, bcrypt.hashSync(password, 10), buildingId, districtId, phone, now);
    db.prepare("INSERT INTO user_roles (user_id, role) VALUES (?, 'SYSTEM_ADMIN')").run(userId);
  })();

  await setSession(userId);
  redirect("/admin/getting-started?welcome=1");
}
