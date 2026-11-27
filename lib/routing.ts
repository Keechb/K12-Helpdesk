import "server-only";
import { getDb } from "./db";
import { findRoute, type RoutingInput } from "./routing-engine";
import type { Priority, RoutingRule, Team, User } from "./types";

export interface RouteOutcome {
  rule: RoutingRule;
  team: Team;
  assignee: User | null;
}

function activeRules(product: "TICKET" | "WORK_ORDER"): RoutingRule[] {
  return getDb().prepare(
    "SELECT * FROM routing_rules WHERE product = ? AND active = 1 ORDER BY sort_order ASC"
  ).all(product) as RoutingRule[];
}

export function routeRequest(product: "TICKET" | "WORK_ORDER", input: RoutingInput): RouteOutcome | null {
  const rule = findRoute(activeRules(product), input);
  if (!rule) return null;
  const db = getDb();
  const team = db.prepare("SELECT * FROM teams WHERE id = ?").get(rule.target_team_id) as Team | undefined;
  if (!team) return null;
  const assignee = rule.target_user_id
    ? (db.prepare("SELECT * FROM users WHERE id = ? AND active = 1").get(rule.target_user_id) as User | undefined) ?? null
    : null;
  return { rule, team, assignee };
}

export function previewRoute(product: "TICKET" | "WORK_ORDER", input: RoutingInput) {
  return routeRequest(product, input);
}

export function defaultEventTeam(): Team | null {
  return (getDb().prepare("SELECT * FROM teams WHERE product = 'EVENT' ORDER BY created_at LIMIT 1").get() as Team | undefined) ?? null;
}

export function normalizePriority(value: string | null | undefined, fallback: Priority = "MEDIUM"): Priority {
  return value === "LOW" || value === "MEDIUM" || value === "HIGH" || value === "URGENT" ? value : fallback;
}
