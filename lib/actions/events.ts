"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  canAccessEvent,
  canApproveEvent,
  canCreateProduct,
  getBuildingsForUser,
} from "@/lib/permissions";
import { defaultEventTeam } from "@/lib/routing";
import type { Event, EventStatus } from "@/lib/types";
import { EVENT_TYPES } from "@/lib/types";

function addActivity(itemType: string, itemId: string, actorId: string | null, kind: string, message: string) {
  getDb().prepare(
    "INSERT INTO activity (id, item_type, item_id, actor_id, kind, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), itemType, itemId, actorId, kind, message, new Date().toISOString());
}

function refreshEvent(id: string) {
  revalidatePath("/events");
  revalidatePath(`/events/${id}`);
  revalidatePath("/my-requests");
  revalidatePath("/");
}

export async function createEventAction(_prev: { error?: string }, formData: FormData) {
  const user = await requireUser();
  if (!canCreateProduct(user, "EVENT")) return { error: "Your role does not have access to event requests." };

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const eventType = String(formData.get("eventType") ?? "");
  const location = String(formData.get("location") ?? "").trim();
  const setupNotes = String(formData.get("setupNotes") ?? "").trim();
  const startRaw = String(formData.get("startAt") ?? "");
  const endRaw = String(formData.get("endAt") ?? "");
  const attendance = Number(formData.get("attendance") ?? 0);

  if (title.length < 4) return { error: "Give the event a clear title." };
  if (!EVENT_TYPES.includes(eventType as never)) return { error: "Choose an event type." };
  if (!location) return { error: "Add the room or space requested." };
  if (!startRaw || !endRaw) return { error: "Choose a start and end time." };
  const start = new Date(startRaw);
  const end = new Date(endRaw);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return { error: "Those dates are not valid." };
  if (end <= start) return { error: "The event must end after it starts." };
  if (start.getTime() < Date.now() - 3_600_000) return { error: "Event requests must be for a future date and time." };

  let buildingId = String(formData.get("buildingId") ?? "");
  if (["STAFF", "BUILDING_ADMIN"].includes(user.role)) buildingId = user.building_id ?? "";
  const allowedBuildings = getBuildingsForUser(user);
  if (!buildingId || !allowedBuildings.some((b) => b.id === buildingId)) {
    return { error: "You do not have access to request an event for that building." };
  }
  if (!description) return { error: "Add a short description of the event." };

  const db = getDb();
  const max = db.prepare("SELECT COALESCE(MAX(seq), 3000) AS m FROM events").get() as { m: number };
  const seq = max.m + 1;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const team = defaultEventTeam();

  db.prepare(
    `INSERT INTO events (id, seq, number, title, description, event_type, building_id, location, start_at, end_at, status, requester_id, expected_attendance, setup_notes, assigned_team_id, created_at, updated_at, decided_by, decided_at, decision_note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'REQUESTED', ?, ?, ?, ?, ?, ?, NULL, NULL, NULL)`
  ).run(
    id, seq, `EVT-${seq}`, title, description, eventType, buildingId, location, start.toISOString(), end.toISOString(),
    user.id, Number.isFinite(attendance) ? Math.max(0, Math.round(attendance)) : 0, setupNotes, team?.id ?? null, now, now
  );

  addActivity("EVENT", id, user.id, "created", "submitted this event request.");
  if (team) addActivity("EVENT", id, null, "routed", `${team.name} added to the request.`);

  refreshEvent(id);
  redirect(`/events/${id}?created=1`);
}

export async function decideEventAction(formData: FormData) {
  const user = await requireUser();
  const eventId = String(formData.get("eventId") ?? "");
  const status = String(formData.get("status") ?? "") as EventStatus;
  if (!["APPROVED", "DENIED", "COMPLETED", "CANCELLED"].includes(status)) return;
  const db = getDb();
  const event = db.prepare("SELECT * FROM events WHERE id = ?").get(eventId) as Event | undefined;
  if (!event) return;
  if (!canApproveEvent(user, event)) return;
  const note = String(formData.get("decisionNote") ?? "").trim();
  const now = new Date().toISOString();
  db.prepare(
    "UPDATE events SET status = ?, decided_by = ?, decided_at = ?, decision_note = ?, updated_at = ? WHERE id = ?"
  ).run(status, user.id, now, note || event.decision_note, now, eventId);
  addActivity("EVENT", eventId, user.id, "decision", `${status === "APPROVED" ? "approved" : status === "DENIED" ? "declined" : status === "COMPLETED" ? "marked completed" : "cancelled"} this event request.`);
  if (note) addActivity("EVENT", eventId, user.id, "note", `Decision note: ${note}`);
  refreshEvent(eventId);
}

export async function assignEventTeamAction(formData: FormData) {
  const user = await requireUser();
  const eventId = String(formData.get("eventId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const db = getDb();
  const event = db.prepare("SELECT * FROM events WHERE id = ?").get(eventId) as Event | undefined;
  if (!event) return;
  if (!canApproveEvent(user, event)) return;
  let teamName = "no team";
  if (teamId) {
    const team = db.prepare("SELECT id, name, product FROM teams WHERE id = ?").get(teamId) as { id: string; name: string; product: string } | undefined;
    if (!team || (team.product !== "EVENT" && team.product !== "BOTH")) return;
    teamName = team.name;
  }
  db.prepare("UPDATE events SET assigned_team_id = ?, updated_at = ? WHERE id = ?").run(teamId || null, new Date().toISOString(), eventId);
  addActivity("EVENT", eventId, user.id, "assigned", `updated event setup coverage to ${teamName}.`);
  refreshEvent(eventId);
}

export async function addEventCommentAction(formData: FormData) {
  const user = await requireUser();
  const eventId = String(formData.get("eventId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return;
  const db = getDb();
  const event = db.prepare("SELECT * FROM events WHERE id = ?").get(eventId) as Event | undefined;
  if (!event) return;
  if (!canAccessEvent(user, event)) return;
  db.prepare(
    "INSERT INTO comments (id, item_type, item_id, author_id, body, is_internal, created_at) VALUES (?, 'EVENT', ?, ?, ?, 0, ?)"
  ).run(crypto.randomUUID(), eventId, user.id, body, new Date().toISOString());
  addActivity("EVENT", eventId, user.id, "comment", "added a comment.");
  refreshEvent(eventId);
}
