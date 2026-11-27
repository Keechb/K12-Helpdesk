"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCog,
  Users,
} from "lucide-react";
import { updateUserAction } from "@/lib/actions/admin";
import { ROLES, ROLE_META, PRODUCTS, PRODUCT_META, isWorkRole, type Role, type Product } from "@/lib/types";
import { Avatar } from "@/components/ui";
import { RolePicker } from "@/components/admin/role-picker";

const PRODUCT_ICONS: Record<Product, React.ReactNode> = {
  TICKET: <ShieldCheck size={13} />,
  WORK_ORDER: <Layers size={13} />,
  EVENT: <Users size={13} />,
};

export function UserForm({
  user,
  buildings,
  teams,
  saved,
  created,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    roles: Role[];
    title: string;
    phone: string;
    active: number;
    building_id: string | null;
    products: string[];
    buildings: string[];
    avatar_color: string;
  };
  buildings: { id: string; name: string; code: string }[];
  teams: { id: string; name: string }[];
  saved?: boolean;
  created?: boolean;
}) {
  const [state, formAction, pending] = useActionState(updateUserAction, {} as { error?: string });
  const [selectedRoles, setSelectedRoles] = useState<Role[]>(user.roles.length ? user.roles : [user.role]);
  const [selectedProducts, setSelectedProducts] = useState<string[]>(user.products);
  const [selectedBuildings, setSelectedBuildings] = useState<string[]>(user.buildings);

  function toggle(list: string[], value: string) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  const primaryRole = ROLES.find((role) => selectedRoles.includes(role)) ?? user.role;
  const needsBuilding = selectedRoles.some((role) => ["BUILDING_ADMIN", "STAFF", "STUDENT"].includes(role));
  const isScopedRole = selectedRoles.some((role) => isWorkRole(role));
  const hasDistrictWideScope = selectedRoles.some((role) => ["SYSTEM_ADMIN", "DISTRICT_ADMIN", "IT_ADMIN"].includes(role));
  const hasBroadProductAccess = selectedRoles.some((role) => ["SYSTEM_ADMIN", "DISTRICT_ADMIN", "BUILDING_ADMIN", "STAFF"].includes(role));
  const canHandleWork = isScopedRole || selectedRoles.some((role) => ["BUILDING_ADMIN", "DISTRICT_ADMIN", "SYSTEM_ADMIN"].includes(role));
  const needsProductSelection = isScopedRole && !hasBroadProductAccess;
  const visibility = selectedRoles.some((role) => ["SYSTEM_ADMIN", "DISTRICT_ADMIN"].includes(role))
    ? "District-wide"
    : selectedRoles.includes("IT_ADMIN")
      ? "District-wide IT"
      : selectedRoles.includes("BUILDING_ADMIN")
        ? "Assigned building"
        : isScopedRole
          ? `${selectedBuildings.length} buildings`
          : selectedRoles.includes("STAFF")
            ? "Own requests + assigned building"
            : "Own requests + devices";
  const productSummary = hasBroadProductAccess
    ? "All workspaces"
    : isScopedRole
      ? selectedProducts.length
        ? selectedProducts.map((p) => PRODUCT_META[p as Product].singular).join(", ")
        : "None selected"
      : selectedRoles.includes("STUDENT")
        ? "Technology tickets"
        : "—";

  return (
    <form action={formAction} className="user-edit-grid">
      <div className="stack">
        {saved ? (
          <div className="notice notice-green">
            <CheckCircle2 size={15} className="notice-icon" />
            <span>Permissions updated. Changes apply the next time this user loads a page.</span>
          </div>
        ) : null}
        {created ? (
          <div className="notice notice-blue">
            <Sparkles size={15} className="notice-icon" />
            <span>
              User created. {isScopedRole ? "Now review product and building access below." : "They can sign in with the password you set."}
            </span>
          </div>
        ) : null}
        {state?.error ? (
          <div className="notice notice-red">
            <AlertCircle size={15} className="notice-icon" />
            <span>{state.error}</span>
          </div>
        ) : null}

        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Profile</div>
              <div className="card-sub">Identity, roles, and account status</div>
            </div>
            <UserCog size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            <input type="hidden" name="userId" value={user.id} />
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="name">Full name <span className="req">*</span></label>
                <input id="name" name="name" className="input" defaultValue={user.name} required />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="email">District email <span className="req">*</span></label>
                <input id="email" name="email" type="email" className="input" defaultValue={user.email} required />
              </div>
              <div className="field full">
                <label className="field-label">Roles <span className="req">*</span></label>
                <RolePicker selected={selectedRoles} onChange={setSelectedRoles} primaryRole={user.role} />
                <span className="field-hint">
                  Select every role this person should hold. The primary badge is the role used for display and directory ordering.
                </span>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="title">Job title</label>
                <input id="title" name="title" className="input" defaultValue={user.title} placeholder="e.g. Principal, Science Teacher" />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="phone">Phone</label>
                <input id="phone" name="phone" className="input" defaultValue={user.phone} placeholder="(555) 555-0100" />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="buildingId">
                  Home building {needsBuilding ? <span className="req">*</span> : null}
                </label>
                <select id="buildingId" name="buildingId" className="select" defaultValue={user.building_id ?? ""} required={needsBuilding}>
                  <option value="">{needsBuilding ? "Select a building…" : "No home building"}</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <span className="field-hint">
                  {needsBuilding
                    ? "One of the selected roles needs a home building for its scope."
                    : "Used for display and assignment context."}
                </span>
              </div>
            </div>

            <div className="form-section">
              <div className="form-grid">
                <div className="field">
                  <label className="field-label" htmlFor="password">Reset password</label>
                  <div style={{ position: "relative" }}>
                    <KeyRound size={13} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
                    <input id="password" name="password" type="text" className="input" style={{ paddingLeft: 32 }} placeholder="Leave blank to keep current" autoComplete="off" />
                  </div>
                  <span className="field-hint">Set a new temporary password if needed.</span>
                </div>
                <div className="field" style={{ justifyContent: "flex-end" }}>
                  <label className="checkbox-row" style={{ padding: "9px 0" }}>
                    <input type="checkbox" name="active" defaultChecked={Boolean(user.active)} />
                    <span>
                      <strong>Account active</strong>
                      <span className="field-hint" style={{ display: "block" }}>Inactive users cannot sign in.</span>
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>

        {isScopedRole ? (
          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">IT & maintenance permissions</div>
                <div className="card-sub">Control which products and buildings this staff member can cover</div>
              </div>
              <ShieldCheck size={15} style={{ color: "var(--brand)" }} />
            </div>
            <div className="card-pad">
              <div className="form-section" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
                <div className="form-section-title">Product access</div>
                {hasBroadProductAccess ? (
                  <div className="notice notice-blue" style={{ marginTop: 7, fontSize: 11 }}>
                    <ShieldCheck size={14} className="notice-icon" />
                    <span>This person inherits all products from an admin or staff role. Product selection is not needed.</span>
                  </div>
                ) : (
                  <>
                    <div className="form-section-sub">
                      IT and maintenance staff only see workspaces they are assigned. Events access is optional.
                    </div>
                    <div className="choice-grid">
                      {PRODUCTS.map((product) => (
                        <label className="choice-card" key={product}>
                          <input
                            type="checkbox"
                            name="products"
                            value={product}
                            checked={selectedProducts.includes(product)}
                            onChange={() => setSelectedProducts((list) => toggle(list, product))}
                          />
                          <span>
                            <span className="choice-title">{PRODUCT_META[product].label}</span>
                            <span className="choice-sub">{PRODUCT_META[product].description}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {hasDistrictWideScope ? (
                <div className="form-section">
                  <div className="form-section-title">Building coverage</div>
                  <div className="notice notice-blue" style={{ marginTop: 7, fontSize: 11 }}>
                    <ShieldCheck size={14} className="notice-icon" />
                    <span>This person has district-wide access through an admin or IT Admin role.</span>
                  </div>
                </div>
              ) : (
                <div className="form-section">
                  <div className="form-section-title">Building coverage</div>
                  <div className="form-section-sub">
                    Only requests for these buildings appear in this staff member&apos;s queue.
                  </div>
                  <div className="choice-grid">
                    {buildings.map((b) => (
                      <label className="choice-card" key={b.id}>
                        <input
                          type="checkbox"
                          name="buildings"
                          value={b.id}
                          checked={selectedBuildings.includes(b.id)}
                          onChange={() => setSelectedBuildings((list) => toggle(list, b.id))}
                        />
                        <span>
                          <span className="choice-title">{b.name}</span>
                          <span className="choice-sub">{b.code}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  <div className="row" style={{ marginTop: 8, gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setSelectedBuildings(buildings.map((b) => b.id))}
                    >
                      Select all buildings
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedBuildings([])}>
                      Clear
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}

        <div className="form-actions" style={{ justifyContent: "flex-start" }}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
            {pending ? "Saving…" : "Save user & permissions"}
          </button>
          <Link href="/admin/users" className="btn btn-secondary btn-lg">Cancel</Link>
        </div>
      </div>

      <aside className="stack">
        <div className="aside-card accent">
          <div className="section-head">
            <div className="section-title">Access preview</div>
            <ShieldCheck size={15} style={{ color: "var(--brand)" }} />
          </div>
          <div className="user-preview-head">
            <Avatar name={user.name} color={user.avatar_color} />
            <div>
              <div className="person-name">{user.name}</div>
              <div className="person-sub">
                {selectedRoles.length > 1 ? `${selectedRoles.length} roles` : ROLE_META[primaryRole].label}
              </div>
            </div>
          </div>
          <div className="access-preview">
            <div className="access-row">
              <span>Roles</span>
              <strong>{selectedRoles.map((role) => ROLE_META[role].label).join(", ") || "None selected"}</strong>
            </div>
            <div className="access-row">
              <span>Visibility</span>
              <strong>{visibility}</strong>
            </div>
            <div className="access-row">
              <span>Products</span>
              <strong>{productSummary}</strong>
            </div>
            <div className="access-row">
              <span>Work handling</span>
              <strong>{canHandleWork ? "Assign & close" : "Submit & comment"}</strong>
            </div>
          </div>
          {needsProductSelection && !selectedProducts.length ? (
            <div className="notice notice-amber" style={{ marginTop: 11, fontSize: 10.8 }}>
              <AlertCircle size={13} className="notice-icon" />
              <span>Select at least one product or this staff member will see no workspaces.</span>
            </div>
          ) : null}
        </div>

        <div className="aside-card">
          <div className="section-head">
            <div className="section-title">Team membership</div>
            <Users size={15} style={{ color: "var(--muted)" }} />
          </div>
          {teams.length ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {teams.map((team) => (
                <div key={team.id} className="between">
                  <span className="team-chip"><span className="team-dot" style={{ background: "var(--brand)" }} />{team.name}</span>
                </div>
              ))}
              <Link href={`/admin/teams`} className="card-link" style={{ marginTop: 4 }}>
                Manage teams →
              </Link>
            </div>
          ) : (
            <p className="muted small">
              Not on a team yet. Teams can be assigned work and routed tickets.{" "}
              <Link href="/admin/teams" style={{ color: "var(--brand)" }}>Manage teams</Link>.
            </p>
          )}
        </div>

        <div className="aside-card" style={{ background: "var(--surface-soft)" }}>
          <div className="row" style={{ alignItems: "flex-start", gap: 8 }}>
            <Lock size={14} style={{ color: "var(--muted)", marginTop: 1 }} />
            <div className="tiny muted" style={{ lineHeight: 1.55 }}>
              Only system admins can change roles, access scopes, and IT or maintenance permissions. Changes are
              enforced on every page and server action.
            </div>
          </div>
        </div>
      </aside>
    </form>
  );
}
