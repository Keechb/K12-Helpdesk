"use server";

import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { findHeaderIndex, parseCsv } from "@/lib/csv";
import {
  IT_ROLES,
  PRIORITIES,
  PRODUCTS,
  ROLE_META,
  ROLES,
  TEAM_PRODUCTS,
  TICKET_CATEGORIES,
  WORK_ROLES,
  isWorkRole,
} from "@/lib/types";
import type { Building, Priority, Role } from "@/lib/types";

async function adminUser() {
  const user = await requireUser();
  if (!user.roles.includes("SYSTEM_ADMIN")) return null;
  return user;
}

function parseOptionalUrl(raw: string): { value: string | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { value: null, error: "Enter a valid http or https URL." };
    }
    return { value: url.toString() };
  } catch {
    return { value: null, error: "Enter a valid URL." };
  }
}

function refreshAdmin() {
  revalidatePath("/admin");
  revalidatePath("/admin/getting-started");
  revalidatePath("/admin/users");
  revalidatePath("/admin/teams");
  revalidatePath("/admin/routing");
  revalidatePath("/admin/buildings");
  revalidatePath("/admin/templates");
  revalidatePath("/tickets");
  revalidatePath("/work-orders");
  revalidatePath("/events");
}

export async function completeOnboardingAction() {
  const admin = await adminUser();
  if (!admin) return;
  getDb().prepare("UPDATE users SET onboarding_completed_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    admin.id
  );
  revalidatePath("/admin");
  revalidatePath("/admin/getting-started");
  redirect("/admin");
}

export async function updateUserAction(_prev: { error?: string; success?: string }, formData: FormData) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can change user permissions." };
  const id = String(formData.get("userId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const roles = Array.from(
    new Set(formData.getAll("roles").map(String).filter((value) => (ROLES as readonly string[]).includes(value)))
  ) as Role[];
  const title = String(formData.get("title") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const buildingId = String(formData.get("buildingId") ?? "");
  const password = String(formData.get("password") ?? "");
  const active = formData.get("active") === "on" ? 1 : 0;

  if (!name || !email) return { error: "Name and email are required." };
  if (!roles.length) return { error: "Select at least one role." };
  if (id === admin.id && !roles.includes("SYSTEM_ADMIN")) {
    return { error: "You cannot remove your own System Admin role." };
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address." };
  if (roles.some((value) => ["BUILDING_ADMIN", "STAFF", "STUDENT"].includes(value)) && !buildingId) {
    return { error: "One of the selected roles needs an assigned building." };
  }

  const db = getDb();
  const duplicate = db.prepare("SELECT id FROM users WHERE lower(email) = ? AND id != ?").get(email, id);
  if (duplicate) return { error: "Another account is already using that email." };

  const building = buildingId ? db.prepare("SELECT * FROM buildings WHERE id = ?").get(buildingId) as Building | undefined : undefined;
  if (buildingId && !building) return { error: "That building does not exist." };

  const existing = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as { id: string; role: Role; password_hash: string } | undefined;
  if (!existing) return { error: "User not found." };

  const primaryRole = roles.includes(existing.role)
    ? existing.role
    : ROLES.find((value) => roles.includes(value)) ?? roles[0];

  db.prepare(
    "UPDATE users SET name = ?, email = ?, role = ?, title = ?, phone = ?, building_id = ?, active = ?, password_hash = ? WHERE id = ?"
  ).run(
    name,
    email,
    primaryRole,
    title,
    phone,
    buildingId || null,
    id === admin.id ? 1 : active,
    password ? bcrypt.hashSync(password, 8) : existing.password_hash,
    id
  );

  db.prepare("DELETE FROM user_roles WHERE user_id = ?").run(id);
  for (const role of roles) {
    db.prepare("INSERT INTO user_roles (user_id, role) VALUES (?, ?)").run(id, role);
  }

  if (roles.some((value) => isWorkRole(value))) {
    const products = formData.getAll("products").map(String).filter((p) => (PRODUCTS as readonly string[]).includes(p));
    const buildings = roles.includes("IT_ADMIN") ? [] : formData.getAll("buildings").map(String);
    db.prepare("DELETE FROM user_products WHERE user_id = ?").run(id);
    for (const product of products) {
      db.prepare("INSERT INTO user_products (user_id, product) VALUES (?, ?)").run(id, product);
    }
    db.prepare("DELETE FROM user_buildings WHERE user_id = ?").run(id);
    for (const b of buildings) {
      if (db.prepare("SELECT 1 FROM buildings WHERE id = ?").get(b)) {
        db.prepare("INSERT INTO user_buildings (user_id, building_id) VALUES (?, ?)").run(id, b);
      }
    }
  } else {
    db.prepare("DELETE FROM user_products WHERE user_id = ?").run(id);
    db.prepare("DELETE FROM user_buildings WHERE user_id = ?").run(id);
  }

  refreshAdmin();
  revalidatePath(`/admin/users/${id}`);
  redirect(`/admin/users/${id}?saved=1`);
}

export async function createUserAction(_prev: { error?: string }, formData: FormData) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can create users." };
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const roles = Array.from(
    new Set(formData.getAll("roles").map(String).filter((value) => (ROLES as readonly string[]).includes(value)))
  ) as Role[];
  const primaryRole = ROLES.find((value) => roles.includes(value));
  const title = String(formData.get("title") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const buildingId = String(formData.get("buildingId") ?? "");
  const password = String(formData.get("password") ?? "") || "demo1234";

  if (!name || !email) return { error: "Name and email are required." };
  if (!roles.length || !primaryRole) return { error: "Select at least one role." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address." };
  if (roles.some((value) => ["BUILDING_ADMIN", "STAFF", "STUDENT"].includes(value)) && !buildingId) {
    return { error: "One of the selected roles needs an assigned building." };
  }
  const db = getDb();
  if (db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(email)) {
    return { error: "An account already exists with that email." };
  }
  if (buildingId && !db.prepare("SELECT 1 FROM buildings WHERE id = ?").get(buildingId)) {
    return { error: "That building does not exist." };
  }

  const id = crypto.randomUUID();
  const colors = ["#0e7a5f", "#2563eb", "#7c3aed", "#c2410c", "#0e7490", "#be123c"];
  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, title, building_id, district_id, phone, avatar_color, active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(
    id, name, email, bcrypt.hashSync(password, 8), primaryRole, title,
    buildingId || null, admin.district_id, phone,
    colors[Math.floor(Math.random() * colors.length)], new Date().toISOString()
  );

  for (const role of roles) {
    db.prepare("INSERT INTO user_roles (user_id, role) VALUES (?, ?)").run(id, role);
  }

  refreshAdmin();
  redirect(`/admin/users/${id}?created=1`);
}

function normalizeRoleKey(value: string) {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

export async function importUsersAction(
  _prev: {
    error?: string;
    success?: boolean;
    imported?: number;
    skipped?: number;
    errors?: { row: number; message: string }[];
  },
  formData: FormData
) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can import users." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV file to import." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { error: "The CSV file must be smaller than 2 MB." };
  }

  const defaultPassword = String(formData.get("defaultPassword") ?? "");
  if (defaultPassword.length < 8) {
    return { error: "Set a temporary password with at least 8 characters." };
  }

  const rows = parseCsv(await file.text()).filter((row) => row.some((value) => value.trim() !== ""));
  if (rows.length < 2) return { error: "The CSV needs a header row and at least one user." };
  if (rows.length > 501) return { error: "Import at most 500 users at a time." };

  const headers = rows[0];
  const nameIndex = findHeaderIndex(headers, ["Name", "Full Name", "User"]);
  const emailIndex = findHeaderIndex(headers, ["Email", "District Email", "Email Address"]);
  const roleIndex = findHeaderIndex(headers, ["Role", "Roles", "User Role"]);
  const buildingIndex = findHeaderIndex(headers, ["Building", "Home Building", "Location"]);
  const titleIndex = findHeaderIndex(headers, ["Title", "Job Title"]);
  const passwordIndex = findHeaderIndex(headers, ["Password", "Temporary Password"]);

  if (nameIndex === -1 || emailIndex === -1 || roleIndex === -1) {
    return { error: "Missing required columns. Expected headers: Name, Email, Role, Building, Title, Password." };
  }

  const db = getDb();
  const roleMap = new Map<string, Role>();
  for (const role of ROLES) {
    roleMap.set(normalizeRoleKey(role), role);
    roleMap.set(normalizeRoleKey(ROLE_META[role].label), role);
    roleMap.set(normalizeRoleKey(ROLE_META[role].short), role);
  }
  const buildings = db.prepare("SELECT id, name, code FROM buildings").all() as {
    id: string;
    name: string;
    code: string;
  }[];
  const buildingMap = new Map<string, string>();
  for (const building of buildings) {
    buildingMap.set(building.name.trim().toLowerCase(), building.id);
    buildingMap.set(building.code.trim().toLowerCase(), building.id);
  }

  const colors = ["#0e7a5f", "#2563eb", "#7c3aed", "#c2410c", "#0e7490", "#be123c"];
  const errors: { row: number; message: string }[] = [];
  const seenEmails = new Set<string>();
  let imported = 0;
  let skipped = 0;
  const now = new Date().toISOString();

  db.transaction(() => {
    for (let index = 1; index < rows.length; index += 1) {
      const row = rows[index];
      const rowNumber = index + 1;
      const name = (row[nameIndex] ?? "").trim();
      const email = (row[emailIndex] ?? "").trim().toLowerCase();
      const roleValue = (row[roleIndex] ?? "").trim();
      const buildingValue = buildingIndex === -1 ? "" : (row[buildingIndex] ?? "").trim();
      const title = titleIndex === -1 ? "" : (row[titleIndex] ?? "").trim();
      const rowPassword = passwordIndex === -1 ? "" : (row[passwordIndex] ?? "").trim();
      const password = rowPassword || defaultPassword;

      if (!name) {
        errors.push({ row: rowNumber, message: "Name is required." });
        skipped += 1;
        continue;
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        errors.push({ row: rowNumber, message: "Enter a valid email address." });
        skipped += 1;
        continue;
      }
      if (seenEmails.has(email) || db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(email)) {
        errors.push({ row: rowNumber, message: `An account already exists for ${email}.` });
        skipped += 1;
        continue;
      }
      const role = roleMap.get(normalizeRoleKey(roleValue));
      if (!role) {
        errors.push({ row: rowNumber, message: `Unknown role “${roleValue}”. Use a role name such as Staff or IT Technician.` });
        skipped += 1;
        continue;
      }
      const buildingId = buildingValue ? buildingMap.get(buildingValue.toLowerCase()) ?? null : null;
      if (buildingValue && !buildingId) {
        errors.push({ row: rowNumber, message: `Building “${buildingValue}” does not match a building in CampusDesk.` });
        skipped += 1;
        continue;
      }
      if (["BUILDING_ADMIN", "STAFF", "STUDENT"].includes(role) && !buildingId) {
        errors.push({ row: rowNumber, message: `${ROLE_META[role].label} accounts need a home building.` });
        skipped += 1;
        continue;
      }
      if (password.length < 8) {
        errors.push({ row: rowNumber, message: "Password must be at least 8 characters." });
        skipped += 1;
        continue;
      }

      seenEmails.add(email);
      const id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, role, title, building_id, district_id, phone, avatar_color, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, 1, ?)`
      ).run(
        id,
        name,
        email,
        bcrypt.hashSync(password, 8),
        role,
        title || ROLE_META[role].label,
        buildingId,
        admin.district_id,
        colors[Math.floor(Math.random() * colors.length)],
        now
      );
      db.prepare("INSERT INTO user_roles (user_id, role) VALUES (?, ?)").run(id, role);

      if (isWorkRole(role)) {
        const product = (IT_ROLES as readonly string[]).includes(role) ? "TICKET" : "WORK_ORDER";
        db.prepare("INSERT INTO user_products (user_id, product) VALUES (?, ?)").run(id, product);
        if (buildingId) {
          db.prepare("INSERT INTO user_buildings (user_id, building_id) VALUES (?, ?)").run(id, buildingId);
        }
      }
      imported += 1;
    }
  })();

  refreshAdmin();

  if (!imported) {
    return {
      error: "No users were imported. Check the row errors below.",
      imported,
      skipped,
      errors,
    };
  }
  return { success: true, imported, skipped, errors };
}

export async function createTeamAction(_prev: { error?: string }, formData: FormData) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can create teams." };
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const product = String(formData.get("product") ?? "");
  const color = String(formData.get("color") ?? "#0e7a5f");
  const locationNote = String(formData.get("locationNote") ?? "").trim();
  if (!name) return { error: "Give the team a name." };
  if (!TEAM_PRODUCTS.includes(product as never)) return { error: "Choose what the team supports." };

  const db = getDb();
  if (db.prepare("SELECT id FROM teams WHERE lower(name) = ?").get(name.toLowerCase())) {
    return { error: "A team with that name already exists." };
  }
  const id = crypto.randomUUID();
  db.prepare(
    "INSERT INTO teams (id, name, description, product, color, location_note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(id, name, description, product, color, locationNote, new Date().toISOString());

  const members = new Set(formData.getAll("memberIds").map(String));
  for (const memberId of members) {
    if (db.prepare("SELECT 1 FROM users WHERE id = ?").get(memberId)) {
      db.prepare("INSERT INTO team_members (team_id, user_id) VALUES (?, ?)").run(id, memberId);
    }
  }

  refreshAdmin();
  redirect(`/admin/teams/${id}?created=1`);
}

export async function updateTeamAction(_prev: { error?: string }, formData: FormData) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can update teams." };
  const id = String(formData.get("teamId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const product = String(formData.get("product") ?? "");
  const color = String(formData.get("color") ?? "#0e7a5f");
  const locationNote = String(formData.get("locationNote") ?? "").trim();
  if (!name) return { error: "Give the team a name." };
  if (!TEAM_PRODUCTS.includes(product as never)) return { error: "Choose what the team supports." };

  const db = getDb();
  const team = db.prepare("SELECT id FROM teams WHERE id = ?").get(id);
  if (!team) return { error: "Team not found." };
  if (db.prepare("SELECT id FROM teams WHERE lower(name) = ? AND id != ?").get(name.toLowerCase(), id)) {
    return { error: "Another team already uses that name." };
  }

  db.prepare("UPDATE teams SET name = ?, description = ?, product = ?, color = ?, location_note = ? WHERE id = ?").run(
    name, description, product, color, locationNote, id
  );

  if (product !== "BOTH") {
    db.prepare("DELETE FROM routing_rules WHERE target_team_id = ? AND product != ?").run(id, product);
  }

  const members = new Set(formData.getAll("memberIds").map(String));
  db.prepare("DELETE FROM team_members WHERE team_id = ?").run(id);
  for (const memberId of members) {
    if (db.prepare("SELECT 1 FROM users WHERE id = ?").get(memberId)) {
      db.prepare("INSERT INTO team_members (team_id, user_id) VALUES (?, ?)").run(id, memberId);
    }
  }

  refreshAdmin();
  revalidatePath(`/admin/teams/${id}`);
  redirect(`/admin/teams/${id}?saved=1`);
}

export async function deleteTeamAction(formData: FormData) {
  const admin = await adminUser();
  if (!admin) return;
  const id = String(formData.get("teamId") ?? "");
  const db = getDb();
  db.transaction(() => {
    db.prepare("DELETE FROM routing_rules WHERE target_team_id = ?").run(id);
    db.prepare("UPDATE tickets SET assigned_team_id = NULL WHERE assigned_team_id = ?").run(id);
    db.prepare("UPDATE events SET assigned_team_id = NULL WHERE assigned_team_id = ?").run(id);
    db.prepare("DELETE FROM team_members WHERE team_id = ?").run(id);
    db.prepare("DELETE FROM teams WHERE id = ?").run(id);
  })();
  refreshAdmin();
  redirect("/admin/teams");
}

export async function saveRoutingRuleAction(_prev: { error?: string }, formData: FormData) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can edit routing rules." };
  const ruleId = String(formData.get("ruleId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const product = String(formData.get("product") ?? "");
  const sortOrder = Number(formData.get("sortOrder") ?? 100);
  const active = formData.get("active") === "on" ? 1 : 0;
  const targetTeamId = String(formData.get("targetTeamId") ?? "");
  const targetUserId = String(formData.get("targetUserId") ?? "");
  const buildingId = String(formData.get("buildingId") ?? "");
  const category = String(formData.get("category") ?? "");
  const priority = String(formData.get("priority") ?? "");
  const keyword = String(formData.get("keyword") ?? "").trim();

  if (!name) return { error: "Give the rule a name." };
  if (product !== "TICKET" && product !== "WORK_ORDER") return { error: "Choose a valid product." };
  if (!targetTeamId) return { error: "Choose a target team." };

  const db = getDb();
  const team = db.prepare("SELECT * FROM teams WHERE id = ?").get(targetTeamId) as { id: string; product: string } | undefined;
  if (!team) return { error: "That team does not exist." };
  if (team.product !== "BOTH" && team.product !== product) {
    return { error: "The target team does not support this product." };
  }
  if (targetUserId) {
    const tech = db.prepare(
      `SELECT u.id FROM users u JOIN user_products up ON up.user_id = u.id AND up.product = ?
       WHERE u.id = ? AND EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role IN (${WORK_ROLES.map(() => "?").join(", ")})) AND u.active = 1`
    ).get(product, targetUserId, ...WORK_ROLES);
    if (!tech) return { error: "The default assignee must be an IT or maintenance staff member with access to this product." };
  }

  const conditions: Record<string, string> = {};
  if (buildingId) conditions.buildingId = buildingId;
  if (category) conditions.category = category;
  if (priority) conditions.priority = priority;
  if (keyword) conditions.keyword = keyword;

  const now = new Date().toISOString();
  if (ruleId) {
    const existing = db.prepare("SELECT id, product FROM routing_rules WHERE id = ?").get(ruleId) as { id: string; product: string } | undefined;
    if (!existing) return { error: "Rule not found." };
    if (existing.product !== product) {
      // keep product immutable once created to avoid crossing rule sets
      return { error: "A rule cannot change products after creation. Create a new rule instead." };
    }
    db.prepare(
      "UPDATE routing_rules SET name = ?, description = ?, sort_order = ?, active = ?, conditions = ?, target_team_id = ?, target_user_id = ? WHERE id = ?"
    ).run(name, description, Number.isFinite(sortOrder) ? sortOrder : 100, active, JSON.stringify(conditions), targetTeamId, targetUserId || null, ruleId);
  } else {
    db.prepare(
      "INSERT INTO routing_rules (id, name, description, product, sort_order, active, conditions, target_team_id, target_user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(crypto.randomUUID(), name, description, product, Number.isFinite(sortOrder) ? sortOrder : 100, active, JSON.stringify(conditions), targetTeamId, targetUserId || null, now);
  }

  refreshAdmin();
  redirect(`/admin/routing?product=${product}&saved=1`);
}

export async function toggleRoutingRuleAction(formData: FormData) {
  const admin = await adminUser();
  if (!admin) return;
  const id = String(formData.get("ruleId") ?? "");
  const active = formData.get("active") === "1" ? 1 : 0;
  getDb().prepare("UPDATE routing_rules SET active = ? WHERE id = ?").run(active, id);
  refreshAdmin();
  revalidatePath("/admin/routing");
}

export async function deleteRoutingRuleAction(formData: FormData) {
  const admin = await adminUser();
  if (!admin) return;
  const id = String(formData.get("ruleId") ?? "");
  getDb().prepare("DELETE FROM routing_rules WHERE id = ?").run(id);
  refreshAdmin();
  redirect("/admin/routing");
}

export async function createTicketTemplateAction(
  _prev: { error?: string; success?: boolean },
  formData: FormData
) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can create ticket templates." };

  const name = String(formData.get("name") ?? "").trim();
  const product = String(formData.get("product") ?? "");
  const category = String(formData.get("category") ?? "");
  const priority = String(formData.get("priority") ?? "MEDIUM") as Priority;
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!name) return { error: "Give the template a name." };
  if (product !== "TICKET" && product !== "WORK_ORDER") return { error: "Choose a valid workspace." };
  if (!(TICKET_CATEGORIES[product] as readonly string[]).includes(category)) {
    return { error: "Choose a valid category for this workspace." };
  }
  if (!PRIORITIES.includes(priority)) return { error: "Choose a valid priority." };
  if (!title) return { error: "Add the default request title." };
  if (description.length < 10) return { error: "Add a few sentences for the default description." };

  const db = getDb();
  if (db.prepare("SELECT id FROM ticket_templates WHERE product = ? AND lower(name) = ?").get(product, name.toLowerCase())) {
    return { error: "A template with that name already exists in this workspace." };
  }

  db.prepare(
    `INSERT INTO ticket_templates (id, name, product, category, priority, title, description, active, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, 100, ?)`
  ).run(crypto.randomUUID(), name, product, category, priority, title, description, new Date().toISOString());

  refreshAdmin();
  revalidatePath("/tickets/new");
  revalidatePath("/work-orders/new");
  return { success: true };
}

export async function toggleTicketTemplateAction(formData: FormData) {
  const admin = await adminUser();
  if (!admin) return;
  const id = String(formData.get("templateId") ?? "");
  const active = formData.get("active") === "1" ? 1 : 0;
  getDb().prepare("UPDATE ticket_templates SET active = ? WHERE id = ?").run(active, id);
  refreshAdmin();
  revalidatePath("/tickets/new");
  revalidatePath("/work-orders/new");
}

export async function deleteTicketTemplateAction(formData: FormData) {
  const admin = await adminUser();
  if (!admin) return;
  const id = String(formData.get("templateId") ?? "");
  getDb().prepare("DELETE FROM ticket_templates WHERE id = ?").run(id);
  refreshAdmin();
  revalidatePath("/tickets/new");
  revalidatePath("/work-orders/new");
}

export async function createBuildingAction(_prev: { error?: string }, formData: FormData) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can add buildings." };
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const type = String(formData.get("type") ?? "Elementary").trim();
  const address = String(formData.get("address") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const website = parseOptionalUrl(String(formData.get("websiteUrl") ?? ""));
  if (!name || !code) return { error: "Building name and code are required." };
  if (website.error) return { error: `Website link: ${website.error}` };
  const db = getDb();
  if (db.prepare("SELECT id FROM buildings WHERE code = ? OR lower(name) = ?").get(code, name.toLowerCase())) {
    return { error: "A building with that name or code already exists." };
  }
  db.prepare(
    "INSERT INTO buildings (id, name, code, type, address, phone, district_id, website_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), name, code, type, address, phone, admin.district_id, website.value);
  refreshAdmin();
  redirect("/admin/buildings?saved=1");
}

export async function updateBuildingAction(_prev: { error?: string }, formData: FormData) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can update buildings." };
  const id = String(formData.get("buildingId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const type = String(formData.get("type") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const website = parseOptionalUrl(String(formData.get("websiteUrl") ?? ""));
  if (!name || !code) return { error: "Building name and code are required." };
  if (website.error) return { error: `Website link: ${website.error}` };
  const db = getDb();
  const existing = db.prepare("SELECT id FROM buildings WHERE id = ?").get(id);
  if (!existing) return { error: "Building not found." };
  if (db.prepare("SELECT id FROM buildings WHERE (code = ? OR lower(name) = ?) AND id != ?").get(code, name.toLowerCase(), id)) {
    return { error: "Another building uses that name or code." };
  }
  db.prepare(
    "UPDATE buildings SET name = ?, code = ?, type = ?, address = ?, phone = ?, website_url = ? WHERE id = ?"
  ).run(name, code, type, address, phone, website.value, id);
  refreshAdmin();
  redirect(`/admin/buildings/${id}?saved=1`);
}

export async function addEntranceAction(_prev: { error?: string }, formData: FormData) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can manage entrances." };
  const buildingId = String(formData.get("buildingId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const sortOrder = Number(formData.get("sortOrder") ?? 0);
  if (!name) return { error: "Give the entrance a name." };
  const db = getDb();
  if (!db.prepare("SELECT 1 FROM buildings WHERE id = ?").get(buildingId)) {
    return { error: "Building not found." };
  }
  if (db.prepare("SELECT 1 FROM building_entrances WHERE building_id = ? AND lower(name) = ?").get(buildingId, name.toLowerCase())) {
    return { error: "That entrance already exists for this building." };
  }
  db.prepare(
    "INSERT INTO building_entrances (id, building_id, name, description, sort_order, active) VALUES (?, ?, ?, ?, ?, 1)"
  ).run(crypto.randomUUID(), buildingId, name, description, Number.isFinite(sortOrder) ? sortOrder : 0);
  revalidatePath(`/admin/buildings/${buildingId}`);
  revalidatePath("/tickets/new");
  revalidatePath("/work-orders/new");
  redirect(`/admin/buildings/${buildingId}?entrance_added=1`);
}

export async function deleteEntranceAction(formData: FormData) {
  const admin = await adminUser();
  if (!admin) return;
  const entranceId = String(formData.get("entranceId") ?? "");
  const db = getDb();
  const entrance = db.prepare("SELECT building_id FROM building_entrances WHERE id = ?").get(entranceId) as
    | { building_id: string }
    | undefined;
  if (!entrance) return;
  db.prepare("UPDATE tickets SET entrance_id = NULL WHERE entrance_id = ?").run(entranceId);
  db.prepare("DELETE FROM building_entrances WHERE id = ?").run(entranceId);
  revalidatePath(`/admin/buildings/${entrance.building_id}`);
  revalidatePath("/tickets/new");
  revalidatePath("/work-orders/new");
  redirect(`/admin/buildings/${entrance.building_id}?entrance_removed=1`);
}

export async function importLocationsAction(
  _prev: {
    error?: string;
    success?: boolean;
    imported?: number;
    updated?: number;
    skipped?: number;
    errors?: { row: number; message: string }[];
  },
  formData: FormData
) {
  const admin = await adminUser();
  if (!admin) return { error: "Only system admins can import building locations." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV file to import." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { error: "The CSV file must be smaller than 2 MB." };
  }

  const rows = parseCsv(await file.text()).filter((row) => row.some((value) => value.trim() !== ""));
  if (rows.length < 2) return { error: "The CSV needs a header row and at least one location." };
  if (rows.length > 5001) return { error: "Import at most 5,000 locations at a time." };

  const headers = rows[0];
  const roomIndex = findHeaderIndex(headers, ["Room #", "Room", "Room Number", "Room No"]);
  const alternateIndex = findHeaderIndex(headers, ["Alternate Location Name", "Alternate Name", "Alternate Location", "Alt Name"]);
  const buildingIndex = findHeaderIndex(headers, ["Building", "Building Name"]);
  const floorIndex = findHeaderIndex(headers, ["Floor", "Floor #", "Floor Number"]);

  if (roomIndex === -1 || buildingIndex === -1 || floorIndex === -1) {
    return {
      error: "Missing required columns. Expected headers: Room #, Alternate Location Name, Building, Floor.",
    };
  }

  const db = getDb();
  const buildings = db.prepare("SELECT id, name FROM buildings").all() as { id: string; name: string }[];
  const buildingMap = new Map(buildings.map((building) => [building.name, building.id]));
  const errors: { row: number; message: string }[] = [];
  const seen = new Set<string>();
  const touched = new Set<string>();
  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const now = new Date().toISOString();

  const runImport = db.transaction(() => {
    for (let index = 1; index < rows.length; index += 1) {
      const row = rows[index];
      const rowNumber = index + 1;
      const roomNumber = (row[roomIndex] ?? "").trim();
      const alternateName = alternateIndex === -1 ? "" : (row[alternateIndex] ?? "").trim();
      const buildingName = (row[buildingIndex] ?? "").trim();
      const floor = (row[floorIndex] ?? "").trim();

      if (!roomNumber) {
        errors.push({ row: rowNumber, message: "Room # is required." });
        skipped += 1;
        continue;
      }
      if (!buildingName) {
        errors.push({ row: rowNumber, message: "Building is required." });
        skipped += 1;
        continue;
      }
      const buildingId = buildingMap.get(buildingName);
      if (!buildingId) {
        errors.push({ row: rowNumber, message: `Building “${buildingName}” does not exactly match a building in CampusDesk.` });
        skipped += 1;
        continue;
      }
      if (!floor) {
        errors.push({ row: rowNumber, message: "Floor is required." });
        skipped += 1;
        continue;
      }
      const key = `${buildingId}::${roomNumber.toLowerCase()}`;
      if (seen.has(key)) {
        errors.push({ row: rowNumber, message: `Duplicate room # “${roomNumber}” for ${buildingName} in this file.` });
        skipped += 1;
        continue;
      }
      seen.add(key);

      const existing = db.prepare(
        "SELECT id FROM building_locations WHERE building_id = ? AND room_number = ?"
      ).get(buildingId, roomNumber) as { id: string } | undefined;

      if (existing) {
        db.prepare(
          "UPDATE building_locations SET alternate_name = ?, floor = ?, updated_at = ? WHERE id = ?"
        ).run(alternateName || null, floor, now, existing.id);
        updated += 1;
      } else {
        db.prepare(
          `INSERT INTO building_locations (id, building_id, room_number, alternate_name, floor, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(crypto.randomUUID(), buildingId, roomNumber, alternateName || null, floor, now, now);
        imported += 1;
      }
      touched.add(buildingId);
    }
  });

  runImport();

  for (const buildingId of touched) revalidatePath(`/admin/buildings/${buildingId}`);
  revalidatePath("/admin/buildings");
  revalidatePath("/admin/getting-started");

  if (!imported && !updated) {
    return {
      error: "No locations were imported. Check the row errors below.",
      imported,
      updated,
      skipped,
      errors,
    };
  }

  return {
    success: true,
    imported,
    updated,
    skipped,
    errors,
  };
}
