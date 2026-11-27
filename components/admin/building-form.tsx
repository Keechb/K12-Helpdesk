"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Building2, Globe2, MapPin, Phone, ShieldCheck } from "lucide-react";
import { createBuildingAction, updateBuildingAction } from "@/lib/actions/admin";

const TYPES = ["Elementary", "Middle School", "High School", "K-8 School", "Early Childhood", "Administration", "Transportation", "Alternative", "Other"];

export function BuildingForm({
  mode,
  building,
}: {
  mode: "create" | "edit";
  building?: {
    id: string;
    name: string;
    code: string;
    type: string;
    address: string;
    phone: string;
    website_url: string | null;
  };
}) {
  const [createState, createAction, createPending] = useActionState(createBuildingAction, {} as { error?: string });
  const [updateState, updateAction, updatePending] = useActionState(updateBuildingAction, {} as { error?: string });
  const state = mode === "create" ? createState : updateState;
  const pending = mode === "create" ? createPending : updatePending;
  const action = mode === "create" ? createAction : updateAction;

  return (
    <form action={action} className="user-edit-grid">
      <div className="stack">
        {state?.error ? (
          <div className="notice notice-red">
            <AlertCircle size={15} className="notice-icon" />
            <span>{state.error}</span>
          </div>
        ) : null}
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">{mode === "create" ? "New building" : "Building details"}</div>
              <div className="card-sub">Buildings define user scope and request visibility</div>
            </div>
            <Building2 size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            {building ? <input type="hidden" name="buildingId" value={building.id} /> : null}
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="name">Building name <span className="req">*</span></label>
                <input id="name" name="name" className="input" defaultValue={building?.name ?? ""} placeholder="e.g. Jefferson Elementary" required />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="code">Short code <span className="req">*</span></label>
                <input id="code" name="code" className="input" defaultValue={building?.code ?? ""} placeholder="e.g. JES" maxLength={6} required />
                <span className="field-hint">Used on request tables and assignment chips.</span>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="type">Building type</label>
                <select id="type" name="type" className="select" defaultValue={building?.type ?? "Elementary"}>
                  {TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="phone">Front office phone</label>
                <div style={{ position: "relative" }}>
                  <Phone size={13} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
                  <input id="phone" name="phone" className="input" style={{ paddingLeft: 32 }} defaultValue={building?.phone ?? ""} placeholder="(555) 555-0100" />
                </div>
              </div>
              <div className="field full">
                <label className="field-label" htmlFor="address">Address</label>
                <div style={{ position: "relative" }}>
                  <MapPin size={13} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
                  <input id="address" name="address" className="input" style={{ paddingLeft: 32 }} defaultValue={building?.address ?? ""} placeholder="Street address" />
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="websiteUrl">Location website</label>
                <div style={{ position: "relative" }}>
                  <Globe2 size={13} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
                  <input
                    id="websiteUrl"
                    name="websiteUrl"
                    className="input"
                    style={{ paddingLeft: 32 }}
                    defaultValue={building?.website_url ?? ""}
                    placeholder="https://…"
                  />
                </div>
                <span className="field-hint">Optional. Building website for staff and families.</span>
              </div>
            </div>
            <div className="form-actions" style={{ justifyContent: "flex-start" }}>
              <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
                {pending ? "Saving…" : mode === "create" ? "Add building" : "Save building"}
                {!pending ? <ArrowRight size={15} /> : null}
              </button>
              <Link href="/admin/buildings" className="btn btn-secondary btn-lg">Cancel</Link>
            </div>
          </div>
        </div>
      </div>

      <aside className="stack">
        <div className="aside-card accent">
          <div className="section-head">
            <div className="section-title">Why buildings matter</div>
            <ShieldCheck size={15} style={{ color: "var(--brand)" }} />
          </div>
          <div className="next-steps">
            <div className="next-step">
              <span className="next-step-dot">1</span>
              <div>
                <div className="next-step-title">Scope requests</div>
                <div className="next-step-text">Building admins, staff, and students see only their building.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot">2</span>
              <div>
                <div className="next-step-title">Route work</div>
                <div className="next-step-text">Rules can target a specific building before falling back to general rules.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot">3</span>
              <div>
                <div className="next-step-title">Assign staff</div>
                <div className="next-step-text">Staff coverage is a set of buildings plus products.</div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </form>
  );
}
