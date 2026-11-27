"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  canAccessTicket,
  canCreateProduct,
  canViewInternalNotes,
  canWorkTicket,
  getBuildingsForUser,
} from "@/lib/permissions";
import type { Priority, Ticket, TicketStatus } from "@/lib/types";
import { TICKET_CATEGORIES, WORK_ROLES, isWorkRole } from "@/lib/types";
import { normalizePriority, routeRequest } from "@/lib/routing";

function addActivity(itemType: string, itemId: string, actorId: string | null, kind: string, message: string) {
  getDb().prepare(
    "INSERT INTO activity (id, item_type, item_id, actor_id, kind, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), itemType, itemId, actorId, kind, message, new Date().toISOString());
}

function revalidateTicket(ticketId: string, product: string) {
  revalidatePath(product === "TICKET" ? "/tickets" : "/work-orders");
  revalidatePath(`${product === "TICKET" ? "/tickets" : "/work-orders"}/${ticketId}`);
  revalidatePath("/my-requests");
  revalidatePath("/");
}

export async function createTicketAction(_prev: { error?: string }, formData: FormData) {
  const user = await requireUser();
  const product = String(formData.get("product") ?? "");
  if (product !== "TICKET" && product !== "WORK_ORDER") return { error: "Choose a valid request type." };
  if (!canCreateProduct(user, product)) return { error: "Your role does not have access to this request type." };

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const category = String(formData.get("category") ?? "");
  const categories = TICKET_CATEGORIES[product] as readonly string[];
  if (!title || title.length < 4) return { error: "Give your request a short, clear title." };
  if (!description || description.length < 10) return { error: "Add a few details so the team knows what is happening." };
  if (!categories.includes(category)) return { error: "Choose a valid category." };

  let buildingId = String(formData.get("buildingId") ?? "");
  const hasWorkAccess = user.roles.some((role) => isWorkRole(role));
  if (!hasWorkAccess && user.roles.some((role) => ["STAFF", "STUDENT", "BUILDING_ADMIN"].includes(role))) {
    buildingId = user.building_id ?? "";
  }
  const allowedBuildings = getBuildingsForUser(user);
  if (!buildingId || !allowedBuildings.some((b) => b.id === buildingId)) {
    return { error: "You do not have access to create a request for that building." };
  }

  const db = getDb();
  let entranceId: string | null = null;
  let entranceName: string | null = null;
  const requestedEntranceId = String(formData.get("entranceId") ?? "");
  if (requestedEntranceId) {
    const entrance = db.prepare(
      "SELECT id, name FROM building_entrances WHERE id = ? AND building_id = ? AND active = 1"
    ).get(requestedEntranceId, buildingId) as { id: string; name: string } | undefined;
    if (!entrance) return { error: "That entrance is not available for the selected building." };
    entranceId = entrance.id;
    entranceName = entrance.name;
  }

  let priority: Priority = normalizePriority(String(formData.get("priority") ?? "MEDIUM"));
  let deviceName: string | null = null;
  let deviceTag: string | null = null;
  let deviceType: string | null = null;

  if (user.role === "STUDENT") {
    priority = "MEDIUM";
    const deviceId = String(formData.get("deviceId") ?? "");
    if (!deviceId) return { error: "Select the school device you need help with." };
    const device = getDb().prepare("SELECT * FROM devices WHERE id = ? AND user_id = ?").get(deviceId, user.id) as
      | { name: string; asset_tag: string; device_type: string }
      | undefined;
    if (!device) return { error: "That device is not assigned to you." };
    deviceName = device.name;
    deviceTag = device.asset_tag;
    deviceType = device.device_type;
  }

  const base = product === "TICKET" ? 1000 : 2000;
  const prefix = product === "TICKET" ? "TKT" : "WO";
  const max = db.prepare("SELECT COALESCE(MAX(seq), ?) AS m FROM tickets WHERE product = ?").get(base, product) as { m: number };
  const seq = max.m + 1;
  const number = `${prefix}-${seq}`;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const slaHours = priority === "URGENT" ? 2 : priority === "HIGH" ? 8 : priority === "MEDIUM" ? 48 : 120;
  const dueAt = new Date(Date.now() + slaHours * 3_600_000).toISOString();

  const route = routeRequest(product, {
    buildingId,
    category,
    priority,
    title,
    description,
  });

  db.prepare(
    `INSERT INTO tickets (id, seq, number, product, title, description, category, priority, status, requester_id, building_id, location, device_name, device_tag, device_type, entrance_id, entrance_name, assigned_team_id, assigned_to_id, routing_rule_id, resolution, created_at, updated_at, due_at, closed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL)`
  ).run(
    id, seq, number, product, title, description, category, priority, user.id, buildingId, location || "Not specified",
    deviceName, deviceTag, deviceType, entranceId, entranceName, route?.team.id ?? null, route?.assignee?.id ?? null,
    route?.rule.id ?? null, now, now, dueAt
  );

  addActivity(product, id, user.id, "created", "submitted this request.");
  if (route) {
    addActivity(product, id, null, "routed", `Automatically routed to ${route.team.name} using “${route.rule.name}”.`);
    if (route.assignee) {
      addActivity(product, id, null, "assigned", `Assigned to ${route.assignee.name}.`);
    }
  } else {
    addActivity(product, id, null, "routed", "No routing rule matched. This request needs manual triage.");
  }

  revalidateTicket(id, product);
  redirect(`${product === "TICKET" ? "/tickets" : "/work-orders"}/${id}?created=1`);
}

export async function updateTicketStatusAction(formData: FormData) {
  const user = await requireUser();
  const ticketId = String(formData.get("ticketId") ?? "");
  const status = String(formData.get("status") ?? "") as TicketStatus;
  if (!["OPEN", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED"].includes(status)) return;
  const db = getDb();
  const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId) as Ticket | undefined;
  if (!ticket) return;
  if (!canWorkTicket(user, ticket)) return;

  const resolution = String(formData.get("resolution") ?? "").trim();
  const now = new Date().toISOString();
  const closedAt = status === "CLOSED" ? now : null;
  db.prepare("UPDATE tickets SET status = ?, resolution = ?, closed_at = ?, updated_at = ? WHERE id = ?").run(
    status,
    resolution || ticket.resolution,
    closedAt,
    now,
    ticketId
  );
  addActivity(ticket.product, ticketId, user.id, "status", `moved this ${ticket.product === "TICKET" ? "ticket" : "work order"} to ${status.replace("_", " ").toLowerCase()}.`);
  if (resolution) addActivity(ticket.product, ticketId, user.id, "note", `Resolution: ${resolution}`);
  revalidateTicket(ticketId, ticket.product);
}

export async function assignTicketAction(formData: FormData) {
  const user = await requireUser();
  const ticketId = String(formData.get("ticketId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const assigneeId = String(formData.get("assigneeId") ?? "");
  const db = getDb();
  const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId) as Ticket | undefined;
  if (!ticket) return;
  if (!canWorkTicket(user, ticket)) return;

  let team = null as { id: string; name: string; product: string } | null;
  if (teamId) {
    team = (db.prepare("SELECT id, name, product FROM teams WHERE id = ?").get(teamId) as { id: string; name: string; product: string } | undefined) ?? null;
    if (!team) return;
    if (team.product !== "BOTH" && team.product !== ticket.product) return;
  }

  let assignee = null as { id: string; name: string } | null;
  if (assigneeId) {
    const tech = db.prepare(
      `SELECT u.id, u.name FROM users u JOIN user_products up ON up.user_id = u.id AND up.product = ?
       WHERE u.id = ? AND EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role IN (${WORK_ROLES.map(() => "?").join(", ")})) AND u.active = 1`
    ).get(ticket.product, assigneeId, ...WORK_ROLES) as { id: string; name: string } | undefined;
    if (!tech) return;
    assignee = tech;
  }

  db.prepare("UPDATE tickets SET assigned_team_id = ?, assigned_to_id = ?, updated_at = ? WHERE id = ?").run(
    team?.id ?? null,
    assignee?.id ?? null,
    new Date().toISOString(),
    ticketId
  );

  const parts: string[] = [];
  if (team) parts.push(team.name);
  if (assignee) parts.push(assignee.name);
  addActivity(
    ticket.product,
    ticketId,
    user.id,
    "assigned",
    parts.length ? `updated the assignment to ${parts.join(" · ")}.` : "cleared the assignment."
  );
  revalidateTicket(ticketId, ticket.product);
}

export async function claimTicketAction(formData: FormData) {
  const user = await requireUser();
  const ticketId = String(formData.get("ticketId") ?? "");
  const db = getDb();
  const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId) as Ticket | undefined;
  if (!ticket) return;
  if (!canWorkTicket(user, ticket)) return;
  const nextStatus = ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status;
  db.prepare("UPDATE tickets SET assigned_to_id = ?, status = ?, updated_at = ? WHERE id = ?").run(
    user.id,
    nextStatus,
    new Date().toISOString(),
    ticketId
  );
  addActivity(ticket.product, ticketId, user.id, "assigned", "claimed this request.");
  if (nextStatus !== ticket.status) {
    addActivity(ticket.product, ticketId, user.id, "status", "moved this request to in progress.");
  }
  revalidateTicket(ticketId, ticket.product);
}

export async function addTicketCommentAction(formData: FormData) {
  const user = await requireUser();
  const ticketId = String(formData.get("ticketId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const internal = canViewInternalNotes(user) && formData.get("internal") === "on";
  if (!body) return;
  const db = getDb();
  const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId) as Ticket | undefined;
  if (!ticket) return;
  if (!canAccessTicket(user, ticket)) return;
  db.prepare(
    "INSERT INTO comments (id, item_type, item_id, author_id, body, is_internal, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), ticket.product, ticketId, user.id, body, internal ? 1 : 0, new Date().toISOString());
  addActivity(ticket.product, ticketId, user.id, "comment", internal ? "added an internal note." : "added a comment.");
  revalidateTicket(ticketId, ticket.product);
}

export async function updateTicketPriorityAction(formData: FormData) {
  const user = await requireUser();
  const ticketId = String(formData.get("ticketId") ?? "");
  const priority = String(formData.get("priority") ?? "");
  if (!["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority)) return;
  const db = getDb();
  const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId) as Ticket | undefined;
  if (!ticket) return;
  if (!canWorkTicket(user, ticket)) return;
  db.prepare("UPDATE tickets SET priority = ?, updated_at = ? WHERE id = ?").run(priority, new Date().toISOString(), ticketId);
  addActivity(ticket.product, ticketId, user.id, "priority", `changed the priority to ${priority.toLowerCase()}.`);
  revalidateTicket(ticketId, ticket.product);
}
