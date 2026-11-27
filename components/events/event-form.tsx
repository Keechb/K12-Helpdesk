"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Loader2,
  Lock,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import { createEventAction } from "@/lib/actions/events";
import { EVENT_TYPES } from "@/lib/types";

export function EventForm({
  fixedBuilding,
  buildings,
  defaultStart,
  defaultEnd,
  setupTeam,
}: {
  fixedBuilding: { id: string; name: string } | null;
  buildings: { id: string; name: string }[];
  defaultStart: string;
  defaultEnd: string;
  setupTeam: { name: string; color: string } | null;
}) {
  const [state, formAction, pending] = useActionState(createEventAction, {} as { error?: string });
  const [start, setStart] = useState(defaultStart);
  const [end, setEnd] = useState(defaultEnd);
  const [buildingId, setBuildingId] = useState(fixedBuilding?.id ?? buildings[0]?.id ?? "");

  const durationHours =
    start && end && new Date(end) > new Date(start)
      ? Math.round(((new Date(end).getTime() - new Date(start).getTime()) / 3_600_000) * 10) / 10
      : null;

  return (
    <form action={formAction} className="request-layout">
      <div className="stack">
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Event request details</div>
              <div className="card-sub">We&apos;ll send this to your building reviewer and setup crew.</div>
            </div>
            <span className="badge badge-orange">Space request</span>
          </div>
          <div className="card-pad">
            {state?.error ? (
              <div className="notice notice-red" style={{ marginBottom: 15 }}>
                <AlertCircle size={15} className="notice-icon" />
                <span>{state.error}</span>
              </div>
            ) : null}

            <div className="form-grid">
              <div className="field full">
                <label className="field-label" htmlFor="title">Event title <span className="req">*</span></label>
                <input
                  id="title"
                  name="title"
                  className="input"
                  placeholder="e.g. Fall Family Science Night"
                  required
                  maxLength={140}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="eventType">Event type <span className="req">*</span></label>
                <select id="eventType" name="eventType" className="select" required defaultValue="">
                  <option value="">Select a type…</option>
                  {EVENT_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="attendance">Expected attendance</label>
                <div style={{ position: "relative" }}>
                  <Users
                    size={14}
                    style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }}
                  />
                  <input
                    id="attendance"
                    name="attendance"
                    type="number"
                    min="0"
                    step="1"
                    className="input"
                    style={{ paddingLeft: 32 }}
                    placeholder="e.g. 150"
                    defaultValue={0}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="startAt">Starts <span className="req">*</span></label>
                <input
                  id="startAt"
                  name="startAt"
                  type="datetime-local"
                  className="input"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="endAt">Ends <span className="req">*</span></label>
                <input
                  id="endAt"
                  name="endAt"
                  type="datetime-local"
                  className="input"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  required
                />
                <span className="field-hint">
                  {durationHours ? `${durationHours} hour${durationHours === 1 ? "" : "s"} including setup access.` : "End time must be after the start time."}
                </span>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="buildingId">Building <span className="req">*</span></label>
                {fixedBuilding ? (
                  <>
                    <input type="hidden" name="buildingId" value={fixedBuilding.id} />
                    <div className="input locked-field">
                      <Building2 size={14} />
                      {fixedBuilding.name}
                      <Lock size={12} style={{ marginLeft: "auto", color: "var(--muted-light)" }} />
                    </div>
                  </>
                ) : (
                  <select
                    id="buildingId"
                    name="buildingId"
                    className="select"
                    value={buildingId}
                    onChange={(e) => setBuildingId(e.target.value)}
                    required
                  >
                    <option value="">Select a building…</option>
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="field">
                <label className="field-label" htmlFor="location">Room / space requested <span className="req">*</span></label>
                <div style={{ position: "relative" }}>
                  <MapPin
                    size={14}
                    style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }}
                  />
                  <input
                    id="location"
                    name="location"
                    className="input"
                    style={{ paddingLeft: 32 }}
                    placeholder="e.g. Multipurpose Room & Cafeteria"
                    required
                  />
                </div>
              </div>

              <div className="field full">
                <label className="field-label" htmlFor="description">Event description <span className="req">*</span></label>
                <textarea
                  id="description"
                  name="description"
                  className="textarea"
                  placeholder="Who is attending? What is the purpose of the event? Will there be food, performances, or vendors?"
                  required
                />
              </div>

              <div className="field full">
                <label className="field-label" htmlFor="setupNotes">Setup & equipment needs</label>
                <textarea
                  id="setupNotes"
                  name="setupNotes"
                  className="textarea"
                  style={{ minHeight: 86 }}
                  placeholder="Tables, chairs, AV, microphones, power, trash cans, parking, custodial support…"
                />
              </div>
            </div>

            <div className="form-actions">
              <Link href="/events" className="btn btn-ghost">Cancel</Link>
              <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
                {pending ? <Loader2 size={15} className="spin" /> : <CalendarPlus size={15} />}
                {pending ? "Submitting…" : "Submit event request"}
                {!pending ? <ArrowRight size={15} /> : null}
              </button>
            </div>
          </div>
        </div>
      </div>

      <aside className="stack request-aside">
        <div className="aside-card accent">
          <div className="section-head">
            <div className="section-title">Approval flow</div>
            <CheckCircle2 size={15} style={{ color: "var(--brand)" }} />
          </div>
          <div className="next-steps">
            <div className="next-step">
              <span className="next-step-dot">1</span>
              <div>
                <div className="next-step-title">Request submitted</div>
                <div className="next-step-text">Your building admin and facilities team are notified.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot">2</span>
              <div>
                <div className="next-step-title">Space review</div>
                <div className="next-step-text">The building admin approves or declines the request.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot">3</span>
              <div>
                <div className="next-step-title">Setup confirmed</div>
                <div className="next-step-text">The setup crew coordinates tables, AV, and turnover.</div>
              </div>
            </div>
          </div>
        </div>

        <div className="aside-card">
          <div className="section-head">
            <div className="section-title">Setup coverage</div>
            <CalendarDays size={15} style={{ color: "var(--muted)" }} />
          </div>
          {setupTeam ? (
            <div className="route-team">
              <span className="route-team-mark" style={{ background: setupTeam.color }}>
                {setupTeam.name.charAt(0)}
              </span>
              <div>
                <div className="route-team-name">{setupTeam.name}</div>
                <div className="route-team-rule">Assigned when the request is created</div>
              </div>
            </div>
          ) : (
            <p className="muted small">A system admin can add an event setup team.</p>
          )}
          <div className="sla-chip">
            <Clock3 size={13} />
            <span>Review target</span>
            <strong>2 business days</strong>
          </div>
        </div>

        <div className="aside-card" style={{ background: "var(--surface-soft)" }}>
          <div className="row" style={{ alignItems: "flex-start", gap: 8 }}>
            <Sparkles size={15} style={{ color: "var(--brand)", marginTop: 1 }} />
            <div className="tiny muted" style={{ lineHeight: 1.55 }}>
              <strong style={{ color: "var(--ink-soft)" }}>Good to include:</strong> estimated attendance,
              food or vendors, AV needs, and whether the space needs to be ready before or after school.
            </div>
          </div>
        </div>
      </aside>
    </form>
  );
}
