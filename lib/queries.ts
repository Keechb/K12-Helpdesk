import "server-only";
import { getDb } from "./db";
import { getDistrictName } from "./env";
import { canAccessEvent, canAccessTicket, eventScope, getUserProducts, rolesOf, ticketScope } from "./permissions";
import type {
  Activity,
  Building,
  BuildingEntrance,
  BuildingLocation,
  Comment,
  Device,
  Event,
  EventStatus,
  EventWithPeople,
  Priority,
  Product,
  RoutingRule,
  SafeUser,
  Team,
  Ticket,
  TicketStatus,
  TicketTemplate,
  TicketWithPeople,
  User,
  Role,
} from "./types";
import { WORK_ROLES, highestRoleRank, isWorkRole } from "./types";

const WORK_ROLE_PLACEHOLDERS = WORK_ROLES.map(() => "?").join(", ");

export interface TicketFilters {
  status?: string;
  priority?: string;
  building?: string;
  team?: string;
  assignee?: string;
  category?: string;
  q?: string;
  sort?: string;
}

const TICKET_SELECT = `
  SELECT t.*,
    req.name AS requester_name,
    req.role AS requester_role,
    req.avatar_color AS requester_color,
    b.name AS building_name,
    b.code AS building_code,
    team.name AS team_name,
    team.color AS team_color,
    asg.name AS assignee_name,
    asg.avatar_color AS assignee_color,
    (SELECT COUNT(*) FROM comments c WHERE c.item_type = t.product AND c.item_id = t.id) AS comment_count
  FROM tickets t
  JOIN users req ON req.id = t.requester_id
  JOIN buildings b ON b.id = t.building_id
  LEFT JOIN teams team ON team.id = t.assigned_team_id
  LEFT JOIN users asg ON asg.id = t.assigned_to_id
`;

const EVENT_SELECT = `
  SELECT e.*,
    req.name AS requester_name,
    req.role AS requester_role,
    req.avatar_color AS requester_color,
    b.name AS building_name,
    b.code AS building_code,
    team.name AS team_name,
    team.color AS team_color
  FROM events e
  JOIN users req ON req.id = e.requester_id
  JOIN buildings b ON b.id = e.building_id
  LEFT JOIN teams team ON team.id = e.assigned_team_id
`;

export function listTickets(
  user: SafeUser,
  product: "TICKET" | "WORK_ORDER",
  filters: TicketFilters = {},
  limit = 250
): TicketWithPeople[] {
  const db = getDb();
  const scope = ticketScope(user, product);
  const clauses = [scope.clause];
  const params: (string | number)[] = [...scope.params];

  if (filters.status === "open") {
    clauses.push("t.status IN ('OPEN','IN_PROGRESS','ON_HOLD')");
  } else if (filters.status === "closed") {
    clauses.push("t.status IN ('RESOLVED','CLOSED')");
  } else if (filters.status && ["OPEN", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED"].includes(filters.status)) {
    clauses.push("t.status = ?");
    params.push(filters.status);
  }
  if (filters.priority && ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(filters.priority)) {
    clauses.push("t.priority = ?");
    params.push(filters.priority);
  }
  if (filters.building) {
    clauses.push("t.building_id = ?");
    params.push(filters.building);
  }
  if (filters.team) {
    clauses.push("t.assigned_team_id = ?");
    params.push(filters.team);
  }
  if (filters.category) {
    clauses.push("t.category = ?");
    params.push(filters.category);
  }
  if (filters.assignee === "me") {
    clauses.push("t.assigned_to_id = ?");
    params.push(user.id);
  } else if (filters.assignee === "unassigned") {
    clauses.push("t.assigned_to_id IS NULL");
  } else if (filters.assignee) {
    clauses.push("t.assigned_to_id = ?");
    params.push(filters.assignee);
  }
  if (filters.q) {
    clauses.push("(lower(t.title) LIKE ? OR lower(t.description) LIKE ? OR lower(t.number) LIKE ? OR lower(t.location) LIKE ?)");
    const q = `%${filters.q.toLowerCase()}%`;
    params.push(q, q, q, q);
  }

  const order = filters.status === "closed"
    ? "t.closed_at DESC, t.updated_at DESC"
    : `CASE t.status WHEN 'OPEN' THEN 0 WHEN 'IN_PROGRESS' THEN 1 WHEN 'ON_HOLD' THEN 2 WHEN 'RESOLVED' THEN 3 ELSE 4 END,
       CASE t.priority WHEN 'URGENT' THEN 0 WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END,
       t.created_at DESC`;

  return db.prepare(`${TICKET_SELECT} WHERE ${clauses.join(" AND ")} ORDER BY ${order} LIMIT ?`).all(...params, limit) as TicketWithPeople[];
}

export function getTicketById(user: SafeUser, id: string): TicketWithPeople | null {
  const db = getDb();
  const row = db.prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(id) as TicketWithPeople | undefined;
  if (!row) return null;
  if (!canAccessTicket(user, row)) return null;
  return row;
}

export function getTicketRaw(id: string): Ticket | null {
  return (getDb().prepare("SELECT * FROM tickets WHERE id = ?").get(id) as Ticket | undefined) ?? null;
}

export interface TicketStats {
  total: number;
  open: number;
  inProgress: number;
  onHold: number;
  unassigned: number;
  urgent: number;
  overdue: number;
  closedRecent: number;
  closedAll: number;
  avgResolutionDays: number | null;
  categories: { category: string; count: number }[];
  totalAll: number;
}

export function getTicketStats(user: SafeUser, product: "TICKET" | "WORK_ORDER"): TicketStats {
  const db = getDb();
  const scope = ticketScope(user, product);
  const rows = db.prepare(
    `SELECT t.status, t.priority, t.due_at, t.closed_at, t.created_at, t.category, t.assigned_to_id
     FROM tickets t WHERE ${scope.clause}`
  ).all(...scope.params) as Pick<Ticket, "status" | "priority" | "due_at" | "closed_at" | "created_at" | "category" | "assigned_to_id">[];

  const now = new Date();
  const cutoff = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const open = rows.filter((r) => ["OPEN", "IN_PROGRESS", "ON_HOLD"].includes(r.status));
  const closed = rows.filter((r) => r.status === "CLOSED" && r.closed_at);
  const resolutionDays = closed
    .filter((r) => r.closed_at)
    .map((r) => (new Date(r.closed_at!).getTime() - new Date(r.created_at).getTime()) / 86_400_000);
  const categoriesMap = new Map<string, number>();
  for (const r of open) categoriesMap.set(r.category, (categoriesMap.get(r.category) ?? 0) + 1);

  return {
    total: open.length,
    open: rows.filter((r) => r.status === "OPEN").length,
    inProgress: rows.filter((r) => r.status === "IN_PROGRESS").length,
    onHold: rows.filter((r) => r.status === "ON_HOLD").length,
    unassigned: open.filter((r) => !r.assigned_to_id).length,
    urgent: open.filter((r) => r.priority === "URGENT").length,
    overdue: open.filter((r) => r.due_at && new Date(r.due_at) < now).length,
    closedRecent: closed.filter((r) => r.closed_at! >= cutoff).length,
    closedAll: rows.filter((r) => r.status === "RESOLVED" || r.status === "CLOSED").length,
    avgResolutionDays: resolutionDays.length ? Math.round((resolutionDays.reduce((a, b) => a + b, 0) / resolutionDays.length) * 10) / 10 : null,
    categories: [...categoriesMap.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count).slice(0, 6),
    totalAll: rows.length,
  };
}

export interface CommentWithAuthor extends Comment {
  author_name: string;
  author_role: Role;
  author_color: string;
}

export function getComments(itemType: "TICKET" | "WORK_ORDER" | "EVENT", itemId: string, includeInternal: boolean): CommentWithAuthor[] {
  const db = getDb();
  const internalClause = includeInternal ? "" : "AND c.is_internal = 0";
  return db.prepare(
    `SELECT c.*, u.name AS author_name, u.role AS author_role, u.avatar_color AS author_color
     FROM comments c JOIN users u ON u.id = c.author_id
     WHERE c.item_type = ? AND c.item_id = ? ${internalClause}
     ORDER BY c.created_at ASC`
  ).all(itemType, itemId) as CommentWithAuthor[];
}

export interface ActivityWithActor extends Activity {
  actor_name: string | null;
  actor_color: string | null;
}

export function getActivity(itemType: "TICKET" | "WORK_ORDER" | "EVENT", itemId: string): ActivityWithActor[] {
  return getDb().prepare(
    `SELECT a.*, u.name AS actor_name, u.avatar_color AS actor_color
     FROM activity a LEFT JOIN users u ON u.id = a.actor_id
     WHERE a.item_type = ? AND a.item_id = ?
     ORDER BY a.created_at ASC`
  ).all(itemType, itemId) as ActivityWithActor[];
}

export function getTeamsForProduct(product: Product): Team[] {
  const db = getDb();
  if (product === "EVENT") {
    return db.prepare("SELECT * FROM teams WHERE product = 'EVENT' ORDER BY name").all() as Team[];
  }
  return db.prepare("SELECT * FROM teams WHERE product = ? OR product = 'BOTH' ORDER BY name").all(product) as Team[];
}

export function getTeamById(id: string): Team | null {
  return (getDb().prepare("SELECT * FROM teams WHERE id = ?").get(id) as Team | undefined) ?? null;
}

export interface TeamMemberInfo {
  id: string;
  name: string;
  email: string;
  role: Role;
  title: string;
  avatar_color: string;
  products: string;
  buildings: string;
}

export function getTeamRoster(teamId: string): TeamMemberInfo[] {
  const rows = getDb().prepare(
    `SELECT u.id, u.name, u.email, u.role, u.title, u.avatar_color,
      COALESCE((SELECT group_concat(product, ',') FROM user_products WHERE user_id = u.id), '') AS products,
      COALESCE((SELECT group_concat(b2.name, ', ') FROM user_buildings ub2 JOIN buildings b2 ON b2.id = ub2.building_id WHERE ub2.user_id = u.id), '') AS buildings
     FROM team_members tm JOIN users u ON u.id = tm.user_id
     WHERE tm.team_id = ? AND u.active = 1
     ORDER BY u.name`
  ).all(teamId) as TeamMemberInfo[];
  return rows;
}

export interface TeamWithMembers extends Team {
  members: TeamMemberInfo[];
  open_items: number;
}

export function getTeamsWithMembers(): TeamWithMembers[] {
  const teams = getDb().prepare("SELECT * FROM teams ORDER BY name").all() as Team[];
  const workload = getTeamWorkload();
  return teams.map((team) => ({
    ...team,
    members: getTeamRoster(team.id),
    open_items: workload[team.id] ?? 0,
  }));
}

export function getTeamWorkload(): Record<string, number> {
  const rows = getDb().prepare(
    `SELECT assigned_team_id, COUNT(*) AS count FROM tickets
     WHERE status IN ('OPEN','IN_PROGRESS','ON_HOLD') AND assigned_team_id IS NOT NULL
     GROUP BY assigned_team_id`
  ).all() as { assigned_team_id: string; count: number }[];
  return Object.fromEntries(rows.map((r) => [r.assigned_team_id, r.count]));
}

export function getTechniciansForProduct(product: Product, buildingId?: string): (SafeUser & { team_names: string })[] {
  const db = getDb();
  const params: string[] = [product, ...WORK_ROLES];
  let buildingClause = "";
  if (buildingId) {
    buildingClause = "AND (EXISTS (SELECT 1 FROM user_roles ur2 WHERE ur2.user_id = u.id AND ur2.role = 'IT_ADMIN') OR ub.building_id = ? OR ub.building_id IS NULL)";
    params.push(buildingId);
  }
  const rows = db.prepare(
    `SELECT DISTINCT u.*, b.name AS building_name,
      COALESCE((SELECT group_concat(role, ',') FROM user_roles WHERE user_id = u.id), u.role) AS role_list,
      COALESCE((SELECT group_concat(t.name, ', ') FROM team_members tm JOIN teams t ON t.id = tm.team_id WHERE tm.user_id = u.id), '') AS team_names
     FROM users u
     JOIN user_products up ON up.user_id = u.id AND up.product = ?
     LEFT JOIN user_buildings ub ON ub.user_id = u.id
     LEFT JOIN buildings b ON b.id = u.building_id
     WHERE EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role IN (${WORK_ROLE_PLACEHOLDERS}))
       AND u.active = 1 ${buildingClause}
     ORDER BY u.name`
  ).all(...params) as (User & { building_name: string | null; role_list: string; team_names: string })[];
  return rows.map(({ password_hash: _p, role_list, ...u }) => ({
    ...u,
    roles: (role_list ? role_list.split(",") : [u.role]) as Role[],
    products: [product] as Product[],
  }));
}

export function getAssignableTechnicians(ticket: Ticket): { id: string; name: string; color: string; title: string }[] {
  const db = getDb();
  const rows = db.prepare(
    `SELECT DISTINCT u.id, u.name, u.avatar_color AS color, u.title
     FROM users u
     JOIN user_products up ON up.user_id = u.id AND up.product = ?
     LEFT JOIN user_buildings ub ON ub.user_id = u.id
     LEFT JOIN team_members tm ON tm.user_id = u.id AND tm.team_id = ?
     WHERE EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role IN (${WORK_ROLE_PLACEHOLDERS}))
       AND u.active = 1
       AND (EXISTS (SELECT 1 FROM user_roles ur2 WHERE ur2.user_id = u.id AND ur2.role = 'IT_ADMIN') OR ub.building_id = ? OR tm.team_id IS NOT NULL OR u.id = ?)
     ORDER BY u.name`
  ).all(ticket.product, ticket.assigned_team_id ?? "", ...WORK_ROLES, ticket.building_id, ticket.assigned_to_id ?? "") as {
    id: string; name: string; color: string; title: string;
  }[];
  return rows;
}

export function getBuildingById(id: string): Building | null {
  return (getDb().prepare("SELECT * FROM buildings WHERE id = ?").get(id) as Building | undefined) ?? null;
}

export function getBuildings(): Building[] {
  return getDb().prepare("SELECT * FROM buildings ORDER BY name").all() as Building[];
}

export function getConfiguredDistrictName(): string {
  const row = getDb().prepare("SELECT name FROM districts ORDER BY rowid LIMIT 1").get() as { name: string } | undefined;
  return row?.name?.trim() || getDistrictName();
}

export function getBuildingEntrances(buildingId: string, activeOnly = false): BuildingEntrance[] {
  return getDb().prepare(
    `SELECT * FROM building_entrances
     WHERE building_id = ? ${activeOnly ? "AND active = 1" : ""}
     ORDER BY sort_order, name`
  ).all(buildingId) as BuildingEntrance[];
}

export function getEntrancesForBuildings(buildingIds: string[]): BuildingEntrance[] {
  if (!buildingIds.length) return [];
  const placeholders = buildingIds.map(() => "?").join(", ");
  return getDb().prepare(
    `SELECT * FROM building_entrances
     WHERE active = 1 AND building_id IN (${placeholders})
     ORDER BY building_id, sort_order, name`
  ).all(...buildingIds) as BuildingEntrance[];
}

export function getBuildingLocations(buildingId: string): BuildingLocation[] {
  return getDb().prepare(
    `SELECT * FROM building_locations
     WHERE building_id = ?
     ORDER BY floor, room_number`
  ).all(buildingId) as BuildingLocation[];
}

export interface BuildingUserRow extends SafeUser {
  association: "Home building" | "Coverage";
}

export function getBuildingUsers(buildingId: string): BuildingUserRow[] {
  const db = getDb();
  const rows = db.prepare(
    `SELECT u.*, b.name AS building_name
     FROM users u LEFT JOIN buildings b ON b.id = u.building_id`
  ).all() as (User & { building_name: string | null })[];

  const roleRows = db.prepare("SELECT user_id, role FROM user_roles").all() as { user_id: string; role: Role }[];
  const roleMap = new Map<string, Role[]>();
  for (const row of roleRows) {
    roleMap.set(row.user_id, [...(roleMap.get(row.user_id) ?? []), row.role]);
  }

  const accessRows = db.prepare("SELECT user_id, building_id FROM user_buildings").all() as {
    user_id: string;
    building_id: string;
  }[];
  const accessMap = new Map<string, Set<string>>();
  for (const row of accessRows) {
    const set = accessMap.get(row.user_id) ?? new Set<string>();
    set.add(row.building_id);
    accessMap.set(row.user_id, set);
  }

  const users: BuildingUserRow[] = [];
  for (const row of rows) {
    const roles = roleMap.get(row.id)?.length ? roleMap.get(row.id)! : [row.role];
    const nonStudentRoles = roles.filter((role) => role !== "STUDENT");
    if (!nonStudentRoles.length) continue;

    const home = row.building_id === buildingId;
    const coverage = roles.some((role) => isWorkRole(role)) && Boolean(accessMap.get(row.id)?.has(buildingId));
    if (!home && !coverage) continue;

    const { password_hash: _p, ...safe } = row;
    users.push({
      ...safe,
      roles,
      association: home ? "Home building" : "Coverage",
    });
  }

  return users.sort((a, b) => {
    const rank = highestRoleRank(b.roles) - highestRoleRank(a.roles);
    return rank || a.name.localeCompare(b.name);
  });
}

export function getDevicesForUser(userId: string): Device[] {
  return getDb().prepare("SELECT * FROM devices WHERE user_id = ? ORDER BY name").all(userId) as Device[];
}

export function getEvents(
  user: SafeUser,
  filters: { status?: string; building?: string; type?: string; q?: string; scope?: "upcoming" | "past" | "all" } = {},
  limit = 250
): EventWithPeople[] {
  const db = getDb();
  const scope = eventScope(user);
  const clauses = [scope.clause];
  const params: string[] = [...scope.params];

  if (filters.status && ["REQUESTED", "APPROVED", "DENIED", "COMPLETED", "CANCELLED"].includes(filters.status)) {
    clauses.push("e.status = ?");
    params.push(filters.status);
  }
  if (filters.building) {
    clauses.push("e.building_id = ?");
    params.push(filters.building);
  }
  if (filters.type) {
    clauses.push("e.event_type = ?");
    params.push(filters.type);
  }
  if (filters.q) {
    clauses.push("(lower(e.title) LIKE ? OR lower(e.description) LIKE ? OR lower(e.number) LIKE ? OR lower(e.location) LIKE ?)");
    const q = `%${filters.q.toLowerCase()}%`;
    params.push(q, q, q, q);
  }
  if (filters.scope === "upcoming") {
    clauses.push("e.end_at >= ?");
    params.push(new Date().toISOString());
    clauses.push("e.status NOT IN ('CANCELLED','DENIED')");
  } else if (filters.scope === "past") {
    clauses.push("e.end_at < ?");
    params.push(new Date().toISOString());
  }

  const order = filters.scope === "past" ? "e.start_at DESC" : "e.start_at ASC";
  return db.prepare(`${EVENT_SELECT} WHERE ${clauses.join(" AND ")} ORDER BY ${order} LIMIT ?`).all(...params, limit) as EventWithPeople[];
}

export function getEventById(user: SafeUser, id: string): EventWithPeople | null {
  const row = getDb().prepare(`${EVENT_SELECT} WHERE e.id = ?`).get(id) as EventWithPeople | undefined;
  if (!row) return null;
  if (!canAccessEvent(user, row)) return null;
  return row;
}

export function getEventRaw(id: string): Event | null {
  return (getDb().prepare("SELECT * FROM events WHERE id = ?").get(id) as Event | undefined) ?? null;
}

export interface EventStats {
  requested: number;
  upcoming: number;
  completed: number;
  totalAttendance: number;
}

export function getEventStats(user: SafeUser): EventStats {
  const db = getDb();
  const scope = eventScope(user);
  const rows = db.prepare(`SELECT e.status, e.start_at, e.end_at, e.expected_attendance FROM events e WHERE ${scope.clause}`).all(...scope.params) as Pick<Event, "status" | "start_at" | "end_at" | "expected_attendance">[];
  const now = new Date().toISOString();
  const upcoming = rows.filter((r) => r.start_at >= now && ["APPROVED", "REQUESTED"].includes(r.status));
  return {
    requested: rows.filter((r) => r.status === "REQUESTED").length,
    upcoming: upcoming.length,
    completed: rows.filter((r) => r.status === "COMPLETED").length,
    totalAttendance: upcoming.reduce((sum, r) => sum + r.expected_attendance, 0),
  };
}

export function getEventsBetween(user: SafeUser, startIso: string, endIso: string): EventWithPeople[] {
  const db = getDb();
  const scope = eventScope(user);
  return db.prepare(
    `${EVENT_SELECT} WHERE ${scope.clause} AND e.start_at >= ? AND e.start_at < ? AND e.status != 'CANCELLED' ORDER BY e.start_at ASC`
  ).all(...scope.params, startIso, endIso) as EventWithPeople[];
}

export function getUpcomingEventsForUser(user: SafeUser, limit = 5): EventWithPeople[] {
  const db = getDb();
  const scope = eventScope(user);
  return db.prepare(
    `${EVENT_SELECT} WHERE ${scope.clause} AND e.end_at >= ? AND e.status IN ('APPROVED','REQUESTED') ORDER BY e.start_at ASC LIMIT ?`
  ).all(...scope.params, new Date().toISOString(), limit) as EventWithPeople[];
}

export function getMyTickets(user: SafeUser): TicketWithPeople[] {
  const db = getDb();
  const products = getUserProducts(user).filter((p): p is "TICKET" | "WORK_ORDER" => p !== "EVENT");
  if (!products.length) return [];
  const clauses = products.map(() => "t.requester_id = ? AND t.product = ?");
  const params: string[] = [];
  for (const product of products) params.push(user.id, product);
  return db.prepare(
    `${TICKET_SELECT} WHERE (${clauses.join(" OR ")}) ORDER BY t.created_at DESC LIMIT 100`
  ).all(...params) as TicketWithPeople[];
}

export function getMyEvents(userId: string): EventWithPeople[] {
  return getDb().prepare(
    `${EVENT_SELECT} WHERE e.requester_id = ? ORDER BY e.start_at DESC LIMIT 100`
  ).all(userId) as EventWithPeople[];
}

export interface RoutingRuleView extends RoutingRule {
  target_team_name: string;
  target_team_color: string;
  target_user_name: string | null;
}

export function getRoutingRules(product?: "TICKET" | "WORK_ORDER"): RoutingRuleView[] {
  const db = getDb();
  const where = product ? "WHERE r.product = ?" : "";
  const params = product ? [product] : [];
  return db.prepare(
    `SELECT r.*, t.name AS target_team_name, t.color AS target_team_color, u.name AS target_user_name
     FROM routing_rules r
     JOIN teams t ON t.id = r.target_team_id
     LEFT JOIN users u ON u.id = r.target_user_id
     ${where} ORDER BY r.product, r.sort_order ASC`
  ).all(...params) as RoutingRuleView[];
}

export function getRoutingRuleById(id: string): RoutingRuleView | null {
  return (getDb().prepare(
    `SELECT r.*, t.name AS target_team_name, t.color AS target_team_color, u.name AS target_user_name
     FROM routing_rules r JOIN teams t ON t.id = r.target_team_id
     LEFT JOIN users u ON u.id = r.target_user_id WHERE r.id = ?`
  ).get(id) as RoutingRuleView | undefined) ?? null;
}

export function getTicketTemplates(
  product?: "TICKET" | "WORK_ORDER",
  activeOnly = true
): TicketTemplate[] {
  const clauses: string[] = [];
  const params: string[] = [];
  if (product) {
    clauses.push("product = ?");
    params.push(product);
  }
  if (activeOnly) clauses.push("active = 1");
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return getDb().prepare(
    `SELECT * FROM ticket_templates ${where} ORDER BY product, sort_order, name`
  ).all(...params) as TicketTemplate[];
}

export interface OnboardingProgress {
  people: number;
  permissions: number;
  locations: number;
  teams: number;
  templates: number;
}

export function getOnboardingProgress(adminId: string): OnboardingProgress {
  const db = getDb();
  const people = db.prepare(
    "SELECT COUNT(*) AS count FROM users WHERE active = 1 AND id != ?"
  ).get(adminId) as { count: number };
  const permissions = db.prepare(
    `SELECT COUNT(*) AS count FROM users u
     WHERE u.id != ? AND u.active = 1
       AND EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role != 'SYSTEM_ADMIN')
       AND (
         u.building_id IS NOT NULL
         OR EXISTS (SELECT 1 FROM user_products p WHERE p.user_id = u.id)
         OR EXISTS (SELECT 1 FROM user_buildings b WHERE b.user_id = u.id)
       )`
  ).get(adminId) as { count: number };
  const locations = db.prepare("SELECT COUNT(*) AS count FROM building_locations").get() as { count: number };
  const teams = db.prepare("SELECT COUNT(*) AS count FROM teams").get() as { count: number };
  const templates = db.prepare("SELECT COUNT(*) AS count FROM ticket_templates").get() as { count: number };
  return {
    people: people.count,
    permissions: permissions.count,
    locations: locations.count,
    teams: teams.count,
    templates: templates.count,
  };
}

export interface AdminUserRow extends SafeUser {
  team_names: string;
  open_assigned: number;
}

export function getAdminUsers(): AdminUserRow[] {
  const db = getDb();
  const rows = db.prepare(
    `SELECT u.*, b.name AS building_name,
      COALESCE((SELECT group_concat(t.name, ', ') FROM team_members tm JOIN teams t ON t.id = tm.team_id WHERE tm.user_id = u.id), '') AS team_names,
      (SELECT COUNT(*) FROM tickets tk WHERE tk.assigned_to_id = u.id AND tk.status IN ('OPEN','IN_PROGRESS','ON_HOLD')) AS open_assigned,
      COALESCE((SELECT group_concat(product, ',') FROM user_products WHERE user_id = u.id), '') AS product_list,
      COALESCE((SELECT group_concat(building_id, ',') FROM user_buildings WHERE user_id = u.id), '') AS coverage_list
     FROM users u LEFT JOIN buildings b ON b.id = u.building_id
     ORDER BY CASE u.role WHEN 'SYSTEM_ADMIN' THEN 0 WHEN 'DISTRICT_ADMIN' THEN 1 WHEN 'BUILDING_ADMIN' THEN 2 WHEN 'IT_ADMIN' THEN 3 WHEN 'IT_TECHNICIAN' THEN 4 WHEN 'MAINTENANCE_TECHNICIAN' THEN 5 WHEN 'CUSTODIAN' THEN 6 WHEN 'MECHANIC' THEN 7 WHEN 'GROUNDSKEEPER' THEN 8 WHEN 'STAFF' THEN 9 ELSE 10 END, u.name`
  ).all() as (User & { building_name: string | null; team_names: string; open_assigned: number; product_list: string; coverage_list: string })[];

  const roleRows = db.prepare("SELECT user_id, role FROM user_roles").all() as { user_id: string; role: Role }[];
  const roleMap = new Map<string, Role[]>();
  for (const row of roleRows) {
    roleMap.set(row.user_id, [...(roleMap.get(row.user_id) ?? []), row.role]);
  }

  return rows.map(({ password_hash: _p, product_list, coverage_list, ...row }) => ({
    ...row,
    roles: roleMap.get(row.id) ?? [row.role],
    products: product_list ? (product_list.split(",") as Product[]) : [],
    buildings: coverage_list ? coverage_list.split(",") : [],
  }));
}

export function getAdminUserById(id: string): SafeUser | null {
  const db = getDb();
  const row = db.prepare(
    `SELECT u.*, b.name AS building_name FROM users u LEFT JOIN buildings b ON b.id = u.building_id WHERE u.id = ?`
  ).get(id) as (User & { building_name: string | null }) | undefined;
  if (!row) return null;
  const products = db.prepare("SELECT product FROM user_products WHERE user_id = ?").all(id) as { product: Product }[];
  const buildings = db.prepare("SELECT building_id FROM user_buildings WHERE user_id = ?").all(id) as { building_id: string }[];
  const roleRows = db.prepare("SELECT role FROM user_roles WHERE user_id = ?").all(id) as { role: Role }[];
  const { password_hash: _p, ...safe } = row;
  return {
    ...safe,
    roles: roleRows.length ? roleRows.map((role) => role.role) : [row.role],
    products: products.map((p) => p.product),
    buildings: buildings.map((b) => b.building_id),
  };
}

export function getUserTeams(userId: string): { id: string; name: string }[] {
  return getDb().prepare(
    `SELECT t.id, t.name FROM team_members tm JOIN teams t ON t.id = tm.team_id WHERE tm.user_id = ? ORDER BY t.name`
  ).all(userId) as { id: string; name: string }[];
}

export interface BuildingWithStats extends Building {
  open_tickets: number;
  open_work_orders: number;
  upcoming_events: number;
  admins: string;
}

export function getBuildingsWithStats(): BuildingWithStats[] {
  const db = getDb();
  const buildings = getBuildings();
  const now = new Date().toISOString();
  return buildings.map((b) => {
    const openTickets = db.prepare("SELECT COUNT(*) AS c FROM tickets WHERE building_id = ? AND product = 'TICKET' AND status IN ('OPEN','IN_PROGRESS','ON_HOLD')").get(b.id) as { c: number };
    const openWork = db.prepare("SELECT COUNT(*) AS c FROM tickets WHERE building_id = ? AND product = 'WORK_ORDER' AND status IN ('OPEN','IN_PROGRESS','ON_HOLD')").get(b.id) as { c: number };
    const upcoming = db.prepare("SELECT COUNT(*) AS c FROM events WHERE building_id = ? AND start_at >= ? AND status IN ('APPROVED','REQUESTED')").get(b.id, now) as { c: number };
    const admins = db.prepare(
      `SELECT group_concat(u.name, ', ') AS names
       FROM users u JOIN user_roles ur ON ur.user_id = u.id
       WHERE u.building_id = ? AND ur.role = 'BUILDING_ADMIN'`
    ).get(b.id) as { names: string | null };
    return {
      ...b,
      open_tickets: openTickets.c,
      open_work_orders: openWork.c,
      upcoming_events: upcoming.c,
      admins: admins.names ?? "Unassigned",
    };
  });
}

export function getAdminOverview() {
  const db = getDb();
  const users = db.prepare("SELECT COUNT(*) AS c FROM users WHERE active = 1").get() as { c: number };
  const techs = db.prepare(
    `SELECT COUNT(DISTINCT u.id) AS c
     FROM users u JOIN user_roles ur ON ur.user_id = u.id
     WHERE ur.role IN (${WORK_ROLE_PLACEHOLDERS}) AND u.active = 1`
  ).get(...WORK_ROLES) as { c: number };
  const buildings = db.prepare("SELECT COUNT(*) AS c FROM buildings").get() as { c: number };
  const teams = db.prepare("SELECT COUNT(*) AS c FROM teams").get() as { c: number };
  const rules = db.prepare("SELECT COUNT(*) AS c FROM routing_rules WHERE active = 1").get() as { c: number };
  const pendingEvents = db.prepare("SELECT COUNT(*) AS c FROM events WHERE status = 'REQUESTED'").get() as { c: number };
  const openTickets = db.prepare("SELECT COUNT(*) AS c FROM tickets WHERE status IN ('OPEN','IN_PROGRESS','ON_HOLD')").get() as { c: number };
  const routedThisMonth = db.prepare("SELECT COUNT(*) AS c FROM tickets WHERE routing_rule_id IS NOT NULL AND created_at >= ?").get(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()) as { c: number };
  return {
    users: users.c,
    techs: techs.c,
    buildings: buildings.c,
    teams: teams.c,
    rules: rules.c,
    pendingEvents: pendingEvents.c,
    openTickets: openTickets.c,
    routedThisMonth: routedThisMonth.c,
  };
}

export interface NotificationItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  tone: string;
  when: string;
}

export function getNotifications(user: SafeUser): NotificationItem[] {
  const db = getDb();
  const items: NotificationItem[] = [];
  const now = new Date().toISOString();
  const roles = rolesOf(user);

  if (roles.some((role) => isWorkRole(role))) {
    const assigned = db.prepare(
      `${TICKET_SELECT} WHERE t.assigned_to_id = ? AND t.status IN ('OPEN','IN_PROGRESS','ON_HOLD') ORDER BY CASE t.priority WHEN 'URGENT' THEN 0 WHEN 'HIGH' THEN 1 ELSE 2 END, t.updated_at DESC LIMIT 4`
    ).all(user.id) as TicketWithPeople[];
    for (const t of assigned) {
      items.push({
        id: t.id,
        title: t.title,
        subtitle: `Assigned to you · ${t.number}`,
        href: `${t.product === "TICKET" ? "/tickets" : "/work-orders"}/${t.id}`,
        tone: t.priority === "URGENT" ? "red" : "blue",
        when: t.updated_at,
      });
    }
    const events = db.prepare(
      `${EVENT_SELECT} WHERE e.assigned_team_id IN (SELECT team_id FROM team_members WHERE user_id = ?) AND e.start_at >= ? AND e.status = 'APPROVED' ORDER BY e.start_at ASC LIMIT 2`
    ).all(user.id, now) as EventWithPeople[];
    for (const e of events) {
      items.push({ id: e.id, title: e.title, subtitle: `Event setup · ${e.number}`, href: `/events/${e.id}`, tone: "orange", when: e.start_at });
    }
  }

  if (roles.some((role) => ["BUILDING_ADMIN", "DISTRICT_ADMIN", "SYSTEM_ADMIN"].includes(role))) {
    const allBuildings = roles.some((role) => ["DISTRICT_ADMIN", "SYSTEM_ADMIN"].includes(role));
    const scope = allBuildings ? "" : "AND e.building_id = ?";
    const params = allBuildings ? [] : [user.building_id ?? ""];
    const pending = db.prepare(
      `${EVENT_SELECT} WHERE e.status = 'REQUESTED' ${scope} ORDER BY e.start_at ASC LIMIT 3`
    ).all(...params) as EventWithPeople[];
    for (const e of pending) {
      items.push({ id: e.id, title: e.title, subtitle: "Event request needs review", href: `/events/${e.id}`, tone: "amber", when: e.created_at });
    }
  }

  if (roles.some((role) => ["SYSTEM_ADMIN", "DISTRICT_ADMIN", "BUILDING_ADMIN"].includes(role))) {
    const allBuildings = roles.some((role) => ["SYSTEM_ADMIN", "DISTRICT_ADMIN"].includes(role));
    let clause = "t.status = 'OPEN' AND t.assigned_to_id IS NULL";
    const params: string[] = [];
    if (!allBuildings) {
      clause += " AND t.building_id = ?";
      params.push(user.building_id ?? "");
    }
    const unassigned = db.prepare(
      `${TICKET_SELECT} WHERE ${clause} ORDER BY CASE t.priority WHEN 'URGENT' THEN 0 WHEN 'HIGH' THEN 1 ELSE 2 END, t.created_at DESC LIMIT 3`
    ).all(...params) as TicketWithPeople[];
    for (const t of unassigned) {
      items.push({
        id: t.id,
        title: t.title,
        subtitle: `Unassigned · ${t.team_name ?? "Needs triage"}`,
        href: `${t.product === "TICKET" ? "/tickets" : "/work-orders"}/${t.id}`,
        tone: t.priority === "URGENT" ? "red" : "gray",
        when: t.created_at,
      });
    }
  }

  if (roles.includes("STAFF") || roles.includes("STUDENT")) {
    const recent = db.prepare(
      `${TICKET_SELECT} WHERE t.requester_id = ? AND t.status != 'CLOSED' ORDER BY t.updated_at DESC LIMIT 4`
    ).all(user.id) as TicketWithPeople[];
    for (const t of recent) {
      items.push({
        id: t.id,
        title: t.title,
        subtitle: `${t.number} · ${t.status.replace("_", " ").toLowerCase()}`,
        href: `${t.product === "TICKET" ? "/tickets" : "/work-orders"}/${t.id}`,
        tone: "blue",
        when: t.updated_at,
      });
    }
  }

  return items.sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime()).slice(0, 6);
}

export interface SearchResults {
  tickets: TicketWithPeople[];
  events: EventWithPeople[];
}

export function searchAll(user: SafeUser, q: string): SearchResults {
  if (!q.trim()) return { tickets: [], events: [] };
  const tickets = getUserProducts(user)
    .filter((p): p is "TICKET" | "WORK_ORDER" => p !== "EVENT")
    .flatMap((product) => listTickets(user, product, { q }, 20));
  const events = getEvents(user, { q }, 20);
  return { tickets: tickets.sort((a, b) => b.created_at.localeCompare(a.created_at)), events };
}
