"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { createUserAction } from "@/lib/actions/admin";
import type { Role } from "@/lib/types";
import { RolePicker } from "@/components/admin/role-picker";

export function NewUserForm({
  buildings,
  emailPlaceholder,
}: {
  buildings: { id: string; name: string }[];
  emailPlaceholder: string;
}) {
  const [state, formAction, pending] = useActionState(createUserAction, {} as { error?: string });
  const [selectedRoles, setSelectedRoles] = useState<Role[]>(["STAFF"]);
  const needsBuilding = selectedRoles.some((role) => ["BUILDING_ADMIN", "STAFF", "STUDENT"].includes(role));

  return (
    <form action={formAction} className="user-edit-grid">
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
              <div className="card-title">New account</div>
              <div className="card-sub">Create a staff, student, IT, or maintenance account</div>
            </div>
            <UserPlus size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="name">Full name <span className="req">*</span></label>
                <input id="name" name="name" className="input" placeholder="First and last name" required />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="email">District email <span className="req">*</span></label>
                <input id="email" name="email" type="email" className="input" placeholder={emailPlaceholder} required />
              </div>
              <div className="field full">
                <label className="field-label">Roles <span className="req">*</span></label>
                <RolePicker selected={selectedRoles} onChange={setSelectedRoles} />
                <span className="field-hint">
                  Select every role this person should hold. Product and building access can be configured after the account is created.
                </span>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="title">Job title</label>
                <input id="title" name="title" className="input" placeholder="e.g. Science Teacher" />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="buildingId">
                  Home building {needsBuilding ? <span className="req">*</span> : null}
                </label>
                <select id="buildingId" name="buildingId" className="select" required={needsBuilding} defaultValue="">
                  <option value="">{needsBuilding ? "Select a building…" : "No home building"}</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="phone">Phone</label>
                <input id="phone" name="phone" className="input" placeholder="(555) 555-0100" />
              </div>
              <div className="field full">
                <label className="field-label" htmlFor="password">Initial password</label>
                <div style={{ position: "relative" }}>
                  <KeyRound size={13} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
                  <input id="password" name="password" type="text" className="input" style={{ paddingLeft: 32 }} placeholder="demo1234" autoComplete="off" />
                </div>
                <span className="field-hint">Leave blank to use the demo password <span className="mono">demo1234</span>.</span>
              </div>
            </div>

            <div className="form-actions">
              <Link href="/admin/users" className="btn btn-secondary">Cancel</Link>
              <button type="submit" className="btn btn-primary" disabled={pending}>
                {pending ? "Creating…" : "Create user"}
                {!pending ? <ArrowRight size={15} /> : null}
              </button>
            </div>
          </div>
        </div>
      </div>

      <aside className="stack">
        <div className="aside-card accent">
          <div className="section-head">
            <div className="section-title">What happens next</div>
            <ShieldCheck size={15} style={{ color: "var(--brand)" }} />
          </div>
          <div className="next-steps">
            <div className="next-step">
              <span className="next-step-dot">1</span>
              <div>
                <div className="next-step-title">Account created</div>
                <div className="next-step-text">The user can sign in with the initial password.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot">2</span>
              <div>
                <div className="next-step-title">Configure access</div>
                <div className="next-step-text">IT and maintenance staff need products and buildings assigned.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot">3</span>
              <div>
                <div className="next-step-title">Add to teams</div>
                <div className="next-step-text">Team membership controls which queues they work.</div>
              </div>
            </div>
          </div>
        </div>

        <div className="aside-card" style={{ background: "var(--surface-soft)" }}>
          <p className="tiny muted" style={{ lineHeight: 1.55 }}>
            Role scopes are enforced automatically. A building admin will only see their building, while
            district and system admins see every campus.
          </p>
        </div>
      </aside>
    </form>
  );
}
