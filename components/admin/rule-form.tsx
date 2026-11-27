"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Filter,
  Route,
  ShieldCheck,
  Sparkles,
  Split,
  Users,
} from "lucide-react";
import { saveRoutingRuleAction } from "@/lib/actions/admin";
import { TICKET_CATEGORIES, type Priority, type Product } from "@/lib/types";

type Rule = {
  id: string;
  name: string;
  description: string;
  product: "TICKET" | "WORK_ORDER";
  sort_order: number;
  active: number;
  conditions: string;
  target_team_id: string;
  target_user_id: string | null;
};

type TeamOption = { id: string; name: string; product: string; color: string };
type TechOption = { id: string; name: string; title: string; products: string[] };

function parseConditions(raw: string): Record<string, string> {
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export function RuleForm({
  mode,
  rule,
  teams,
  technicians,
  buildings,
  initialProduct = "TICKET",
}: {
  mode: "create" | "edit";
  rule?: Rule;
  teams: TeamOption[];
  technicians: TechOption[];
  buildings: { id: string; name: string; code: string }[];
  initialProduct?: "TICKET" | "WORK_ORDER";
}) {
  const [state, formAction, pending] = useActionState(saveRoutingRuleAction, {} as { error?: string });
  const existing = rule ? parseConditions(rule.conditions) : {};
  const [product, setProduct] = useState<"TICKET" | "WORK_ORDER">(rule?.product ?? initialProduct);
  const [teamId, setTeamId] = useState(rule?.target_team_id ?? "");
  const [targetUserId, setTargetUserId] = useState(rule?.target_user_id ?? "");
  const [buildingId, setBuildingId] = useState(existing.buildingId ?? "");
  const [category, setCategory] = useState(existing.category ?? "");
  const [priority, setPriority] = useState(existing.priority ?? "");
  const [keyword, setKeyword] = useState(existing.keyword ?? "");

  const availableTeams = teams.filter((team) => team.product === product || team.product === "BOTH");
  const availableTechs = technicians.filter((tech) => tech.products.includes(product));
  const categories = TICKET_CATEGORIES[product];
  const selectedTeam = availableTeams.find((t) => t.id === teamId);
  const selectedTech = availableTechs.find((t) => t.id === targetUserId);
  const selectedBuilding = buildings.find((b) => b.id === buildingId);

  function changeProduct(next: "TICKET" | "WORK_ORDER") {
    setProduct(next);
    setCategory("");
    setTeamId("");
    setTargetUserId("");
  }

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
              <div className="card-title">Rule details</div>
              <div className="card-sub">Name the rule and choose which product it applies to</div>
            </div>
            <Route size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            {rule ? <input type="hidden" name="ruleId" value={rule.id} /> : null}
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="name">Rule name <span className="req">*</span></label>
                <input id="name" name="name" className="input" defaultValue={rule?.name ?? ""} placeholder="e.g. Student device incidents" required />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="sortOrder">Evaluation order</label>
                <input
                  id="sortOrder"
                  name="sortOrder"
                  type="number"
                  min="1"
                  className="input"
                  defaultValue={rule?.sort_order ?? 100}
                />
                <span className="field-hint">Lower numbers are evaluated first. Catch-all rules usually use 100.</span>
              </div>
              <div className="field full">
                <label className="field-label" htmlFor="description">Description</label>
                <input id="description" name="description" className="input" defaultValue={rule?.description ?? ""} placeholder="What does this rule route, and why?" />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="product">Product <span className="req">*</span></label>
                {rule ? (
                  <>
                    <input type="hidden" name="product" value={product} />
                    <div className="input locked-field">
                      <Route size={14} />
                      {product === "TICKET" ? "Technology Tickets" : "Maintenance Work Orders"}
                    </div>
                    <span className="field-hint">Product cannot change after creation. Create a new rule instead.</span>
                  </>
                ) : (
                  <select id="product" name="product" className="select" value={product} onChange={(e) => changeProduct(e.target.value as "TICKET" | "WORK_ORDER")}>
                    <option value="TICKET">Technology Tickets</option>
                    <option value="WORK_ORDER">Maintenance Work Orders</option>
                  </select>
                )}
              </div>
              <div className="field">
                <label className="field-label" htmlFor="active">Rule status</label>
                <label className="checkbox-row" style={{ padding: "9px 0" }}>
                  <input type="checkbox" id="active" name="active" defaultChecked={rule ? Boolean(rule.active) : true} />
                  <span>
                    <strong>Active</strong>
                    <span className="field-hint" style={{ display: "block" }}>Inactive rules are skipped by the router.</span>
                  </span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Match conditions</div>
              <div className="card-sub">All conditions must match. Leave a field blank to match anything.</div>
            </div>
            <Filter size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="buildingId">Building</label>
                <select id="buildingId" name="buildingId" className="select" value={buildingId} onChange={(e) => setBuildingId(e.target.value)}>
                  <option value="">Any building</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="category">Category</label>
                <select id="category" name="category" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">Any category</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="priority">Priority</label>
                <select id="priority" name="priority" className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="">Any priority</option>
                  <option value="URGENT">Urgent</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="keyword">Keyword in title or description</label>
                <input
                  id="keyword"
                  name="keyword"
                  className="input"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="e.g. projector"
                />
                <span className="field-hint">Case-insensitive substring match. Useful for specific equipment.</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Route to</div>
              <div className="card-sub">Choose the destination queue and optional default assignee</div>
            </div>
            <Split size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="targetTeamId">Target team <span className="req">*</span></label>
                <select
                  id="targetTeamId"
                  name="targetTeamId"
                  className="select"
                  value={teamId}
                  onChange={(e) => {
                    setTeamId(e.target.value);
                    if (!e.target.value) setTargetUserId("");
                  }}
                  required
                >
                  <option value="">Select a team…</option>
                  {availableTeams.map((team) => (
                    <option key={team.id} value={team.id}>{team.name}</option>
                  ))}
                </select>
                {!availableTeams.length ? (
                  <span className="field-hint" style={{ color: "var(--danger)" }}>
                    No teams support this product yet. Create one under Teams first.
                  </span>
                ) : null}
              </div>
              <div className="field">
                <label className="field-label" htmlFor="targetUserId">Default assignee</label>
                <select
                  id="targetUserId"
                  name="targetUserId"
                  className="select"
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                >
                  <option value="">Team queue (no individual)</option>
                  {availableTechs.map((tech) => (
                    <option key={tech.id} value={tech.id}>{tech.name} — {tech.title}</option>
                  ))}
                </select>
                <span className="field-hint">Optional. Leave blank for a shared team queue.</span>
              </div>
            </div>

            <div className="rule-summary">
              <div className="rule-summary-label">Rule preview</div>
              <div className="rule-summary-text">
                When a <strong>{product === "TICKET" ? "technology ticket" : "work order"}</strong>
                {buildingId ? <> for <strong>{selectedBuilding?.name}</strong></> : " from any building"}
                {category ? <> with category <strong>{category}</strong></> : null}
                {priority ? <> at <strong>{priority.toLowerCase()}</strong> priority</> : null}
                {keyword ? <> containing <strong>“{keyword}”</strong></> : null}
                {" "}is created, route it to <strong>{selectedTeam?.name ?? "the selected team"}</strong>
                {selectedTech ? <> and assign <strong>{selectedTech.name}</strong></> : null}.
              </div>
            </div>
          </div>
        </div>

        <div className="form-actions" style={{ justifyContent: "flex-start" }}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
            {pending ? "Saving…" : mode === "create" ? "Create routing rule" : "Save rule"}
            {!pending ? <ArrowRight size={15} /> : null}
          </button>
          <Link href={`/admin/routing?product=${product}`} className="btn btn-secondary btn-lg">Cancel</Link>
        </div>
      </div>

      <aside className="stack">
        <div className="sim-panel">
          <div className="sim-title">How matching works</div>
          <div className="sim-sub">
            The router evaluates active rules from lowest order number to highest and uses the first match.
          </div>
          <div className="next-steps" style={{ gap: 9 }}>
            <div className="next-step">
              <span className="next-step-dot" style={{ background: "rgba(200,232,106,.12)", borderColor: "rgba(200,232,106,.25)", color: "#d3ed92" }}>1</span>
              <div>
                <div className="next-step-title" style={{ color: "#eaf2ee" }}>Filter by product</div>
                <div className="next-step-text" style={{ color: "#9db3a9" }}>Only rules for the request type are considered.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot" style={{ background: "rgba(200,232,106,.12)", borderColor: "rgba(200,232,106,.25)", color: "#d3ed92" }}>2</span>
              <div>
                <div className="next-step-title" style={{ color: "#eaf2ee" }}>Match all conditions</div>
                <div className="next-step-text" style={{ color: "#9db3a9" }}>Building, category, priority, and keyword are ANDed together.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot" style={{ background: "rgba(200,232,106,.12)", borderColor: "rgba(200,232,106,.25)", color: "#d3ed92" }}>3</span>
              <div>
                <div className="next-step-title" style={{ color: "#eaf2ee" }}>Assign the queue</div>
                <div className="next-step-text" style={{ color: "#9db3a9" }}>The first match sets the team and optional default assignee.</div>
              </div>
            </div>
          </div>
        </div>

        <div className="aside-card">
          <div className="section-head">
            <div className="section-title">Tips</div>
            <Sparkles size={15} style={{ color: "var(--brand)" }} />
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <div className="tiny muted" style={{ lineHeight: 1.5 }}>
              <strong>Specific before general.</strong> Put keyword and category rules before catch-all rules.
            </div>
            <div className="tiny muted" style={{ lineHeight: 1.5 }}>
              <strong>Keep a catch-all.</strong> A final rule with no conditions ensures every request lands in a queue.
            </div>
            <div className="tiny muted" style={{ lineHeight: 1.5 }}>
              <strong>Test it.</strong> Use the routing simulator to confirm a sample request matches the rule you expect.
            </div>
          </div>
        </div>

        <div className="aside-card" style={{ background: "var(--surface-soft)" }}>
          <div className="row" style={{ alignItems: "flex-start", gap: 8 }}>
            <ShieldCheck size={14} style={{ color: "var(--muted)", marginTop: 1 }} />
            <span className="tiny muted" style={{ lineHeight: 1.5 }}>
              Only active rules participate in routing. Deactivating a rule leaves its historical assignments intact.
            </span>
          </div>
        </div>
      </aside>
    </form>
  );
}
