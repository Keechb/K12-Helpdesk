"use client";

import { useMemo, useState } from "react";
import { Route, Sparkles, TriangleAlert } from "lucide-react";
import { findRoute } from "@/lib/routing-engine";
import type { Priority, RoutingRule } from "@/lib/types";
import { TICKET_CATEGORIES } from "@/lib/types";

export function RoutingSimulator({
  product,
  rules,
  buildings,
}: {
  product: "TICKET" | "WORK_ORDER";
  rules: RoutingRule[];
  buildings: { id: string; name: string }[];
}) {
  const [buildingId, setBuildingId] = useState(buildings[0]?.id ?? "");
  const [category, setCategory] = useState(
    product === "TICKET" ? "Classroom Technology" : "HVAC"
  );
  const [priority, setPriority] = useState<Priority>("MEDIUM");
  const [keyword, setKeyword] = useState(product === "TICKET" ? "projector" : "");

  const rulesWithNames = rules as (RoutingRule & {
    target_team_name?: string;
    target_team_color?: string;
    target_user_name?: string | null;
  })[];

  const match = useMemo(() => {
    if (!buildingId) return null;
    return findRoute(rules, { buildingId, category, priority, title: keyword, description: "" });
  }, [rules, buildingId, category, priority, keyword]);

  const enriched = match ? rulesWithNames.find((r) => r.id === match.id) : null;

  return (
    <div className="sim-panel">
      <div className="sim-title">Routing simulator</div>
      <div className="sim-sub">
        Test any request against the active rules for this product. The first matching rule wins.
      </div>

      <div className="sim-field">
        <label className="sim-label" htmlFor="sim-building">Building</label>
        <select id="sim-building" className="select" value={buildingId} onChange={(e) => setBuildingId(e.target.value)}>
          {buildings.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>

      <div className="sim-field">
        <label className="sim-label" htmlFor="sim-category">Category</label>
        <select id="sim-category" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
          {TICKET_CATEGORIES[product].map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>
      <div className="sim-field">
        <label className="sim-label" htmlFor="sim-priority">Priority</label>
        <select id="sim-priority" className="select" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
      </div>

      <div className="sim-field">
        <label className="sim-label" htmlFor="sim-keyword">Keyword in title / description</label>
        <input
          id="sim-keyword"
          className="input"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="e.g. projector, leak, safety"
        />
      </div>

      {enriched ? (
        <div className="sim-result">
          <div className="sim-result-label">Matched · order #{enriched.sort_order}</div>
          <div className="sim-result-title">{enriched.name}</div>
          <div className="sim-result-sub">
            Routes to {enriched.target_team_name}
            {enriched.target_user_name ? ` · assigns ${enriched.target_user_name}` : " · shared team queue"}
          </div>
        </div>
      ) : (
        <div className="sim-result-empty">
          <span style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
            <TriangleAlert size={12} /> No active rule matched
          </span>
          This request would need manual triage. Add a catch-all rule to prevent that.
        </div>
      )}

      <div className="sim-foot">
        <Sparkles size={12} />
        {rules.filter((r) => r.active).length} active rules · evaluated in order
      </div>
    </div>
  );
}
