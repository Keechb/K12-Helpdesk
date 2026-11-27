import "server-only";
import { getDb } from "./db";
import type { Building, Product, SafeUser, Ticket, Event, Role } from "./types";
import { PRODUCTS, ROLES, ROLE_META, isWorkRole } from "./types";

const ALL_PRODUCTS: Product[] = [...PRODUCTS];
const ADMIN_ROLES: Role[] = ["SYSTEM_ADMIN", "DISTRICT_ADMIN", "BUILDING_ADMIN"];
const DISTRICT_WIDE_ROLES: Role[] = ["SYSTEM_ADMIN", "DISTRICT_ADMIN", "IT_ADMIN"];

export function rolesOf(user: SafeUser): Role[] {
  const roles = user.roles?.length ? user.roles : [user.role];
  return ROLES.filter((role) => roles.includes(role));
}

export function hasAnyRole(user: SafeUser, roles: readonly Role[]): boolean {
  const assigned = rolesOf(user);
  return assigned.some((role) => roles.includes(role));
}

export function getUserProducts(user: SafeUser): Product[] {
  const roles = rolesOf(user);
  if (roles.some((role) => ADMIN_ROLES.includes(role))) return ALL_PRODUCTS;

  const products = new Set<Product>();
  if (roles.some((role) => isWorkRole(role))) {
    for (const product of user.products ?? []) products.add(product);
  }
  if (roles.includes("STAFF")) {
    products.add("TICKET");
    products.add("WORK_ORDER");
    products.add("EVENT");
  }
  if (roles.includes("STUDENT")) products.add("TICKET");
  return ALL_PRODUCTS.filter((product) => products.has(product));
}

export function canSeeProduct(user: SafeUser, product: Product): boolean {
  return getUserProducts(user).includes(product);
}

export function canCreateProduct(user: SafeUser, product: Product): boolean {
  if (!canSeeProduct(user, product)) return false;
  const roles = rolesOf(user);
  if (roles.every((role) => role === "STUDENT")) return product === "TICKET";
  return true;
}

export function canSubmitWork(user: SafeUser): boolean {
  const roles = rolesOf(user);
  return roles.some((role) => ADMIN_ROLES.includes(role) || isWorkRole(role));
}

export function canManageSystem(user: SafeUser): boolean {
  return rolesOf(user).includes("SYSTEM_ADMIN");
}

export function canViewInternalNotes(user: SafeUser): boolean {
  const roles = rolesOf(user);
  return roles.some((role) => ADMIN_ROLES.includes(role) || isWorkRole(role));
}

export function canApproveEvents(user: SafeUser): boolean {
  return rolesOf(user).some((role) => ADMIN_ROLES.includes(role));
}

export function canManageUsers(user: SafeUser): boolean {
  return rolesOf(user).includes("SYSTEM_ADMIN");
}

export function getBuildingsForUser(user: SafeUser): Building[] {
  const db = getDb();
  const roles = rolesOf(user);

  if (roles.some((role) => DISTRICT_WIDE_ROLES.includes(role))) {
    return db.prepare("SELECT * FROM buildings WHERE district_id = ? ORDER BY name").all(user.district_id) as Building[];
  }

  const ids = new Set<string>();
  if (roles.some((role) => ["BUILDING_ADMIN", "STAFF", "STUDENT"].includes(role)) && user.building_id) {
    ids.add(user.building_id);
  }
  if (roles.some((role) => isWorkRole(role))) {
    const rows = db.prepare("SELECT building_id FROM user_buildings WHERE user_id = ?").all(user.id) as { building_id: string }[];
    for (const row of rows) ids.add(row.building_id);
  }

  if (!ids.size) return [];
  const placeholders = [...ids].map(() => "?").join(", ");
  return db.prepare(`SELECT * FROM buildings WHERE id IN (${placeholders}) ORDER BY name`).all(...ids) as Building[];
}

export function getAccessibleBuildingIds(user: SafeUser): string[] {
  return getBuildingsForUser(user).map((b) => b.id);
}

export function ticketScope(user: SafeUser, product: Product, alias = "t"): { clause: string; params: (string | number)[] } {
  if (!canSeeProduct(user, product)) return { clause: "1 = 0", params: [] };
  const base = `${alias}.product = ?`;
  const roles = rolesOf(user);

  if (roles.includes("SYSTEM_ADMIN")) return { clause: base, params: [product] };

  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (roles.some((role) => ["DISTRICT_ADMIN", "IT_ADMIN"].includes(role))) {
    clauses.push(`${alias}.building_id IN (SELECT id FROM buildings WHERE district_id = ?)`);
    params.push(user.district_id ?? "");
  }
  if (roles.includes("BUILDING_ADMIN")) {
    clauses.push(`${alias}.building_id = ?`);
    params.push(user.building_id ?? "");
  }
  if (roles.some((role) => isWorkRole(role))) {
    clauses.push(`(${alias}.building_id IN (SELECT building_id FROM user_buildings WHERE user_id = ?) OR ${alias}.assigned_to_id = ?)`);
    params.push(user.id, user.id);
  }
  if (roles.includes("STAFF") || roles.includes("STUDENT")) {
    clauses.push(`${alias}.requester_id = ?`);
    params.push(user.id);
  }

  if (!clauses.length) return { clause: "1 = 0", params: [] };
  return { clause: `${base} AND (${clauses.join(" OR ")})`, params: [product, ...params] };
}

export function eventScope(user: SafeUser, alias = "e"): { clause: string; params: string[] } {
  if (!canSeeProduct(user, "EVENT")) return { clause: "1 = 0", params: [] };
  const roles = rolesOf(user);

  if (roles.includes("SYSTEM_ADMIN")) return { clause: "1 = 1", params: [] };

  const clauses: string[] = [];
  const params: string[] = [];

  if (roles.some((role) => ["DISTRICT_ADMIN", "IT_ADMIN"].includes(role))) {
    clauses.push(`${alias}.building_id IN (SELECT id FROM buildings WHERE district_id = ?)`);
    params.push(user.district_id ?? "");
  }
  if (roles.includes("BUILDING_ADMIN")) {
    clauses.push(`${alias}.building_id = ?`);
    params.push(user.building_id ?? "");
  }
  if (roles.some((role) => isWorkRole(role))) {
    clauses.push(`(${alias}.building_id IN (SELECT building_id FROM user_buildings WHERE user_id = ?) OR ${alias}.assigned_team_id IN (SELECT team_id FROM team_members WHERE user_id = ?))`);
    params.push(user.id, user.id);
  }
  if (roles.includes("STAFF") || roles.includes("STUDENT")) {
    clauses.push(`${alias}.requester_id = ?`);
    params.push(user.id);
  }

  if (!clauses.length) return { clause: "1 = 0", params: [] };
  return { clause: `(${clauses.join(" OR ")})`, params };
}

export function canAccessTicket(user: SafeUser, ticket: Ticket): boolean {
  if (!canSeeProduct(user, ticket.product)) return false;
  const db = getDb();
  const roles = rolesOf(user);

  if (roles.includes("SYSTEM_ADMIN")) return true;

  if (roles.some((role) => ["DISTRICT_ADMIN", "IT_ADMIN"].includes(role))) {
    const building = db.prepare("SELECT district_id FROM buildings WHERE id = ?").get(ticket.building_id) as { district_id: string } | undefined;
    if (building?.district_id === user.district_id) return true;
  }
  if (roles.includes("BUILDING_ADMIN") && ticket.building_id === user.building_id) return true;
  if (roles.some((role) => isWorkRole(role))) {
    if (ticket.assigned_to_id === user.id) return true;
    if (db.prepare("SELECT 1 FROM user_buildings WHERE user_id = ? AND building_id = ?").get(user.id, ticket.building_id)) return true;
  }
  if ((roles.includes("STAFF") || roles.includes("STUDENT")) && ticket.requester_id === user.id) return true;
  return false;
}

export function canWorkTicket(user: SafeUser, ticket: Ticket): boolean {
  const roles = rolesOf(user);
  if (!roles.some((role) => ADMIN_ROLES.includes(role) || isWorkRole(role))) return false;
  return canAccessTicket(user, ticket);
}

export function canAccessEvent(user: SafeUser, event: Event): boolean {
  if (!canSeeProduct(user, "EVENT")) return false;
  const db = getDb();
  const roles = rolesOf(user);

  if (roles.includes("SYSTEM_ADMIN")) return true;

  if (roles.some((role) => ["DISTRICT_ADMIN", "IT_ADMIN"].includes(role))) {
    const building = db.prepare("SELECT district_id FROM buildings WHERE id = ?").get(event.building_id) as { district_id: string } | undefined;
    if (building?.district_id === user.district_id) return true;
  }
  if (roles.includes("BUILDING_ADMIN") && event.building_id === user.building_id) return true;
  if (roles.some((role) => isWorkRole(role))) {
    if (db.prepare("SELECT 1 FROM user_buildings WHERE user_id = ? AND building_id = ?").get(user.id, event.building_id)) return true;
    if (event.assigned_team_id && db.prepare("SELECT 1 FROM team_members WHERE user_id = ? AND team_id = ?").get(user.id, event.assigned_team_id)) return true;
  }
  if ((roles.includes("STAFF") || roles.includes("STUDENT")) && event.requester_id === user.id) return true;
  return false;
}

export function canApproveEvent(user: SafeUser, event: Event): boolean {
  const roles = rolesOf(user);
  if (roles.some((role) => ["SYSTEM_ADMIN", "DISTRICT_ADMIN"].includes(role))) return true;
  if (roles.includes("BUILDING_ADMIN") && event.building_id === user.building_id) return true;
  return false;
}

export function scopeDescription(user: SafeUser): { title: string; detail: string } {
  const roles = rolesOf(user);
  if (roles.length > 1) {
    return {
      title: "Combined role access",
      detail: roles.map((role) => ROLE_META[role].label).join(" · "),
    };
  }

  switch (roles[0]) {
    case "SYSTEM_ADMIN":
      return { title: "District-wide access", detail: "All buildings, products, users, and settings." };
    case "DISTRICT_ADMIN":
      return { title: "District-wide access", detail: "All buildings and requests across the district." };
    case "BUILDING_ADMIN":
      return { title: "Building access", detail: "Everything happening at your assigned building." };
    case "IT_ADMIN":
      return { title: "District-wide IT access", detail: "Technology tickets and IT queues across every building." };
    case "IT_TECHNICIAN":
      return { title: "Assigned IT coverage", detail: "Technology tickets for your buildings and product assignments, plus direct assignments." };
    case "MAINTENANCE_TECHNICIAN":
      return { title: "Assigned maintenance coverage", detail: "General maintenance work orders for your buildings, plus direct assignments." };
    case "CUSTODIAN":
      return { title: "Custodial coverage", detail: "Custodial work orders for your buildings, plus direct assignments." };
    case "MECHANIC":
      return { title: "Mechanical coverage", detail: "HVAC, plumbing, electrical, and mechanical work orders, plus direct assignments." };
    case "GROUNDSKEEPER":
      return { title: "Grounds coverage", detail: "Grounds, fields, and exterior work orders for your buildings, plus direct assignments." };
    case "STAFF":
      return { title: "Personal & building access", detail: "Submit requests for your building and follow your own history." };
    case "STUDENT":
      return { title: "Personal access", detail: "Technology help for your assigned devices." };
    default:
      return { title: "No access", detail: "" };
  }
}
