import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  PauseCircle,
  Plus,
  Route,
  Split,
  Workflow,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getBuildings, getRoutingRules } from "@/lib/queries";
import { PRODUCT_META } from "@/lib/types";
import { describeConditions, parseConditions } from "@/lib/routing-engine";
import { toggleRoutingRuleAction } from "@/lib/actions/admin";
import { PageHeader } from "@/components/ui";
import { RoutingSimulator } from "@/components/admin/routing-simulator";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata = { title: "Routing Rules · CampusDesk" };

export default async function AdminRoutingPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const params = await searchParams;
  const raw = params.product;
  const productParam = Array.isArray(raw) ? raw[0] : raw;
  const product: "TICKET" | "WORK_ORDER" = productParam === "WORK_ORDER" ? "WORK_ORDER" : "TICKET";
  const saved = params.saved === "1";
  const rules = getRoutingRules();
  const productRules = rules.filter((r) => r.product === product);
  const buildings = getBuildings();
  const buildingMap = new Map(buildings.map((b) => [b.id, b.name]));
  const activeCount = productRules.filter((r) => r.active).length;

  return (
    <div>
      <PageHeader
        kicker="Automation"
        icon={<Workflow size={13} />}
        title="Routing rules"
        description="Decide where every request lands before a person touches it. Rules match on building, category, priority, and keywords."
        actions={<Link href={`/admin/routing/new?product=${product}`} className="btn btn-primary"><Plus size={15} /> Add rule</Link>}
      />

      {saved ? (
        <div className="notice notice-green" style={{ marginBottom: 14 }}>
          <CheckCircle2 size={15} className="notice-icon" />
          <span>Routing rule saved. New requests will use the updated rule order and conditions.</span>
        </div>
      ) : null}

      <div className="tabs" style={{ border: "1px solid var(--line)", borderRadius: 11, background: "var(--surface)", padding: "0 8px", marginBottom: 16 }}>
        {(["TICKET", "WORK_ORDER"] as const).map((p) => {
          const count = rules.filter((r) => r.product === p).length;
          return (
            <Link key={p} href={`/admin/routing?product=${p}`} className={`tab ${product === p ? "active" : ""}`}>
              {PRODUCT_META[p].label}
              <span className="tab-count">{count}</span>
            </Link>
          );
        })}
      </div>

      <div className="admin-grid">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">{PRODUCT_META[product].label} routing</div>
                <div className="card-sub">
                  {activeCount} active · evaluated from lowest order to highest · first match wins
                </div>
              </div>
              <span className="badge badge-outline"><Route size={11} /> {productRules.length} rules</span>
            </div>
            {productRules.length ? (
              <div className="rule-list">
                {productRules.map((rule) => {
                  const conditions = parseConditions(rule);
                  const pills = describeConditions(conditions, buildingMap.get(conditions.buildingId ?? ""), conditions.category);
                  const isCatchAll = !conditions.buildingId && !conditions.category && !conditions.priority && !conditions.keyword;
                  return (
                    <div className={`rule-row ${rule.active ? "" : "inactive"}`} key={rule.id}>
                      <div className="rule-order">{rule.sort_order}</div>
                      <div className="rule-main">
                        <div className="rule-name">
                          {rule.name}
                          {isCatchAll ? <span className="badge badge-slate" style={{ height: 17, fontSize: 8.5 }}>Catch-all</span> : null}
                          {!rule.active ? <span className="badge badge-gray" style={{ height: 17, fontSize: 8.5 }}>Inactive</span> : null}
                        </div>
                        <div className="rule-desc">{rule.description || "No description."}</div>
                        <div className="rule-conditions">
                          {pills.map((pill, index) => (
                            <span className="condition-pill" key={`${pill}-${index}`}>{pill}</span>
                          ))}
                        </div>
                        <div className="rule-target">
                          <span className="routing-arrow"><ArrowRight size={12} /></span>
                          <span className="team-chip">
                            <span className="team-dot" style={{ background: rule.target_team_color }} />
                            {rule.target_team_name}
                          </span>
                          {rule.target_user_name ? <span className="muted">· assigns {rule.target_user_name}</span> : <span className="muted">· team queue</span>}
                        </div>
                      </div>
                      <div className="rule-actions">
                        <form action={toggleRoutingRuleAction}>
                          <input type="hidden" name="ruleId" value={rule.id} />
                          <input type="hidden" name="active" value={rule.active ? "0" : "1"} />
                          <button
                            type="submit"
                            className={`toggle ${rule.active ? "on" : ""}`}
                            title={rule.active ? "Deactivate rule" : "Activate rule"}
                            aria-label={rule.active ? "Deactivate rule" : "Activate rule"}
                          />
                        </form>
                        <Link href={`/admin/routing/${rule.id}`} className="table-action" title="Edit rule">
                          <Split size={14} />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-icon"><Workflow size={21} /></div>
                <div className="empty-title">No rules yet</div>
                <p className="empty-text">Add a catch-all rule so new requests land in a team queue automatically.</p>
                <Link href={`/admin/routing/new?product=${product}`} className="btn btn-primary btn-sm"><Plus size={14} /> Add first rule</Link>
              </div>
            )}
          </div>

          <div className="notice notice-blue">
            <PauseCircle size={15} className="notice-icon" />
            <span>
              Use the toggle to pause a rule without deleting it. Inactive rules are ignored by the router,
              but historical requests keep their original assignment.
            </span>
          </div>
        </div>

        <RoutingSimulator product={product} rules={productRules} buildings={buildings} />
      </div>
    </div>
  );
}
