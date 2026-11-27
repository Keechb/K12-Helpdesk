import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Small, dependency-free runtime configuration helpers.
 *
 * These are intentionally read lazily so that `next build` does not create
 * runtime files or require production secrets to be present.
 */

export function isDemoMode() {
  return process.env.DEMO_MODE === "true";
}

export function getDataDir() {
  const configured = process.env.CAMPUSDESK_DATA_DIR?.trim();
  return path.resolve(configured || path.join(process.cwd(), "data"));
}

export function getCookieSecure() {
  const configured = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (configured === "true") return true;
  if (configured === "false") return false;
  return process.env.NODE_ENV === "production";
}

let cachedSessionSecret: string | null = null;

/**
 * Use SESSION_SECRET when provided. Otherwise persist a generated secret in
 * the data directory so self-hosted installs work without extra setup and
 * sessions survive restarts.
 */
export function getSessionSecret() {
  if (cachedSessionSecret) return cachedSessionSecret;

  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv) {
    cachedSessionSecret = fromEnv;
    return cachedSessionSecret;
  }

  const secretFile = path.join(getDataDir(), ".session-secret");
  try {
    const existing = fs.readFileSync(secretFile, "utf8").trim();
    if (existing.length >= 32) {
      cachedSessionSecret = existing;
      return cachedSessionSecret;
    }
  } catch {
    // Generate one below.
  }

  const generated = crypto.randomBytes(48).toString("base64url");
  fs.mkdirSync(path.dirname(secretFile), { recursive: true });
  fs.writeFileSync(secretFile, `${generated}\n`, { mode: 0o600 });
  cachedSessionSecret = generated;
  return cachedSessionSecret;
}

export function getDistrictName() {
  const configured = process.env.DISTRICT_NAME?.trim();
  if (configured) return configured;
  return isDemoMode() ? "South Glens Falls CSD" : "Your School District";
}

export function getEmailDomain() {
  const configured = process.env.EMAIL_DOMAIN?.trim().replace(/^@/, "");
  if (configured) return configured;
  return isDemoMode() ? "sgls.org" : "district.org";
}
