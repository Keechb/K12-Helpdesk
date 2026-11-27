"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Layers,
  Palette,
  ShieldCheck,
  Users,
} from "lucide-react";
import { createTeamAction, updateTeamAction } from "@/lib/actions/admin";
import { ROLE_META, TEAM_PRODUCTS, type Role } from "@/lib/types";
import { Avatar } from "@/components/ui";

type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  title: string;
  avatar_color: string;
};

const PRODUCT_OPTIONS: { value: string; label: string; sub: string }[] = TEAM_PRODUCTS.map((value) => ({
  value,
  label:
    value === "TICKET"
      ? "Technology tickets"
      : value === "WORK_ORDER"
        ? "Maintenance work orders"
        : value === "EVENT"
          ? "Event setup"
          : "Tickets + work orders",
  sub:
    value === "TICKET"
      ? "Appears in ticket assignment"
      : value === "WORK_ORDER"
        ? "Appears in work order assignment"
        : value === "EVENT"
          ? "Appears in event setup assignment"
          : "Cross-functional facilities team",
}));

export function TeamForm({
  mode,
  team,
  members,
  selectedIds,
  saved,
  created,
}: {
  mode: "create" | "edit";
  team?: {
    id: string;
    name: string;
    description: string;
    product: string;
    color: string;
    location_note: string;
  };
  members: Member[];
  selectedIds: string[];
  saved?: boolean;
  created?: boolean;
}) {
  const [createState, createAction, createPending] = useActionState(createTeamAction, {} as { error?: string });
  const [updateState, updateAction, updatePending] = useActionState(updateTeamAction, {} as { error?: string });
  const [memberIds, setMemberIds] = useState<string[]>(selectedIds);
  const [product, setProduct] = useState(team?.product ?? "TICKET");
  const [color, setColor] = useState(team?.color ?? "#0e7a5f");
  const [name, setName] = useState(team?.name ?? "");

  const state = mode === "create" ? createState : updateState;
  const pending = mode === "create" ? createPending : updatePending;
  const action = mode === "create" ? createAction : updateAction;

  function toggleMember(id: string) {
    setMemberIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  const productLabel = PRODUCT_OPTIONS.find((p) => p.value === product)?.label ?? product;
  const roleOrder: Role[] = ["IT_ADMIN", "IT_TECHNICIAN", "MAINTENANCE_TECHNICIAN", "CUSTODIAN", "MECHANIC", "GROUNDSKEEPER", "BUILDING_ADMIN", "DISTRICT_ADMIN", "SYSTEM_ADMIN", "STAFF"];
  const memberSections = roleOrder
    .map((role) => ({ role, users: members.filter((m) => m.role === role) }))
    .filter((section) => section.users.length);
  return (
    <form action={action} className="user-edit-grid">
      <div className="stack">
        {saved ? (
          <div className="notice notice-green">
            <CheckCircle2 size={15} className="notice-icon" />
            <span>Team updated. Assignment lists and routing targets now reflect these changes.</span>
          </div>
        ) : null}
        {created ? (
          <div className="notice notice-blue">
            <ShieldCheck size={15} className="notice-icon" />
            <span>Team created. You can now assign it to requests and use it as a routing target.</span>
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
              <div className="card-title">Team details</div>
              <div className="card-sub">Name, purpose, and the product this team supports</div>
            </div>
            <Layers size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            {team ? <input type="hidden" name="teamId" value={team.id} /> : null}
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="name">Team name <span className="req">*</span></label>
                <input
                  id="name"
                  name="name"
                  className="input"
                  placeholder="e.g. Network Operations"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="locationNote">Home base / notes</label>
                <input id="locationNote" name="locationNote" className="input" defaultValue={team?.location_note ?? ""} placeholder="e.g. District Office · IT Suite" />
              </div>
              <div className="field full">
                <label className="field-label" htmlFor="description">What does this team handle?</label>
                <textarea id="description" name="description" className="textarea" style={{ minHeight: 74 }} defaultValue={team?.description ?? ""} placeholder="A short description that helps admins route work to the right team." />
              </div>
              <div className="field full">
                <label className="field-label">Product scope <span className="req">*</span></label>
                <div className="choice-grid">
                  {PRODUCT_OPTIONS.map((option) => (
                    <label className="choice-card" key={option.value}>
                      <input
                        type="radio"
                        name="product"
                        value={option.value}
                        checked={product === option.value}
                        onChange={() => setProduct(option.value)}
                      />
                      <span>
                        <span className="choice-title">{option.label}</span>
                        <span className="choice-sub">{option.sub}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="form-section">
              <div className="section-head">
                <div className="section-title">Appearance</div>
                <Palette size={14} style={{ color: "var(--muted)" }} />
              </div>
              <div className="color-row">
                <input
                  type="color"
                  name="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="color-input"
                  aria-label="Team color"
                />
                <div>
                  <div className="choice-title">Team color</div>
                  <div className="choice-sub">Used on assignment chips, queues, and routing displays.</div>
                </div>
                <span className="route-team-mark" style={{ background: color, marginLeft: "auto", width: 30, height: 30, fontSize: 12 }}>
                  {name.charAt(0) || "T"}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Team members</div>
              <div className="card-sub">{memberIds.length} selected · choose who can be assigned to this team</div>
            </div>
            <Users size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            <div className="member-sections">
              {memberSections.map((section) => (
                <div key={section.role}>
                  <div className="member-section-label">{ROLE_META[section.role].label}</div>
                  <div className="member-select-grid">
                    {section.users.map((member) => (
                      <label className={`member-select-row ${memberIds.includes(member.id) ? "selected" : ""}`} key={member.id}>
                        <input
                          type="checkbox"
                          name="memberIds"
                          value={member.id}
                          checked={memberIds.includes(member.id)}
                          onChange={() => toggleMember(member.id)}
                        />
                        <Avatar name={member.name} color={member.avatar_color} size="sm" />
                        <span style={{ minWidth: 0 }}>
                          <span className="member-select-name">{member.name}</span>
                          <span className="member-select-sub">{member.title}</span>
                        </span>
                        {memberIds.includes(member.id) ? <CheckCircle2 size={14} style={{ color: "var(--brand)", marginLeft: "auto" }} /> : null}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="form-actions" style={{ justifyContent: "flex-start" }}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
            {pending ? "Saving…" : mode === "create" ? "Create team" : "Save team"}
            {!pending ? <ArrowRight size={15} /> : null}
          </button>
          <Link href="/admin/teams" className="btn btn-secondary btn-lg">Cancel</Link>
        </div>
      </div>

      <aside className="stack">
        <div className="aside-card accent">
          <div className="section-head">
            <div className="section-title">Team preview</div>
            <Layers size={15} style={{ color: "var(--brand)" }} />
          </div>
          <div className="team-preview-head">
            <span className="route-team-mark" style={{ background: color, width: 42, height: 42, fontSize: 16 }}>
              {name.charAt(0) || "T"}
            </span>
            <div>
              <div className="person-name" style={{ fontSize: 14 }}>{name || "Untitled team"}</div>
              <div className="person-sub">{productLabel}</div>
            </div>
          </div>
          <div className="access-preview" style={{ marginTop: 12 }}>
            <div className="access-row">
              <span>Members</span>
              <strong>{memberIds.length}</strong>
            </div>
            <div className="access-row">
              <span>Assignable to</span>
              <strong>
                {product === "EVENT"
                  ? "Event requests"
                  : product === "BOTH"
                    ? "Tickets + work orders"
                    : product === "TICKET"
                      ? "Technology tickets"
                      : "Maintenance work orders"}
              </strong>
            </div>
          </div>
        </div>

        <div className="aside-card" style={{ background: "var(--surface-soft)" }}>
          <p className="tiny muted" style={{ lineHeight: 1.55 }}>
            Teams are assignable to requests and can be targets in automated routing rules. Adding or
            removing members changes who sees team-assigned work in their queue.
          </p>
        </div>
      </aside>
    </form>
  );
}
