import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { getDb } from "./db";
import { getCookieSecure, getSessionSecret } from "./env";
import type { SafeUser, User, Role, Product } from "./types";

const COOKIE_NAME = "campusdesk_session";

function sign(value: string) {
  return crypto.createHmac("sha256", getSessionSecret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const aa = Buffer.from(a);
  const bb = Buffer.from(b);
  if (aa.length !== bb.length) return false;
  return crypto.timingSafeEqual(aa, bb);
}

export function encodeSession(userId: string) {
  return `${Buffer.from(userId).toString("base64url")}.${sign(userId)}`;
}

export function decodeSession(value: string | undefined): string | null {
  if (!value) return null;
  const [encoded, signature] = value.split(".");
  if (!encoded || !signature) return null;
  const userId = Buffer.from(encoded, "base64url").toString();
  if (!safeEqual(signature, sign(userId))) return null;
  return userId;
}

function loadSafeUser(id: string): SafeUser | null {
  const db = getDb();
  const row = db.prepare(
    `SELECT u.*, b.name AS building_name
     FROM users u LEFT JOIN buildings b ON b.id = u.building_id
     WHERE u.id = ? AND u.active = 1`
  ).get(id) as (User & { building_name: string | null }) | undefined;
  if (!row) return null;

  const products = db.prepare("SELECT product FROM user_products WHERE user_id = ?").all(id) as { product: Product }[];
  const buildings = db.prepare("SELECT building_id FROM user_buildings WHERE user_id = ?").all(id) as { building_id: string }[];
  const roleRows = db.prepare("SELECT role FROM user_roles WHERE user_id = ?").all(id) as { role: Role }[];
  const roles = roleRows.length ? roleRows.map((row) => row.role) : [row.role];
  const { password_hash: _hash, ...safe } = row;
  return {
    ...safe,
    roles,
    products: products.map((p) => p.product),
    buildings: buildings.map((b) => b.building_id),
  };
}

export const getCurrentUser = cache(async (): Promise<SafeUser | null> => {
  const store = await cookies();
  const userId = decodeSession(store.get(COOKIE_NAME)?.value);
  if (!userId) return null;
  return loadSafeUser(userId);
});

export async function requireUser(): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireSystemAdmin(): Promise<SafeUser> {
  const user = await requireUser();
  if (!user.roles.includes("SYSTEM_ADMIN")) redirect("/tickets");
  return user;
}

export async function setSession(userId: string) {
  const store = await cookies();
  store.set(COOKIE_NAME, encodeSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: getCookieSecure(),
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function authenticate(email: string, password: string) {
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE lower(email) = lower(?) AND active = 1").get(email.trim()) as User | undefined;
  if (!user) return { error: "We couldn't find an account with that email." };
  if (!bcrypt.compareSync(password, user.password_hash)) {
    return { error: "That password doesn't match our records." };
  }
  return { user };
}

export function roleLabel(role: Role) {
  return role
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
