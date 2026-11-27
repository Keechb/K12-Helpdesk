import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Inbox,
  Plus,
  Search,
  Sparkles,
  TriangleAlert,
  Users,
} from "lucide-react";
import type { SafeUser, Product, TicketWithPeople } from "@/lib/types";
import { PRODUCT_META, TICKET_CATEGORIES, ROLE_META, isWorkRole } from "@/lib/types";
import { canCreateProduct, getBuildingsForUser } from "@/lib/permissions";
import {
  getRoutingRules,
  listTickets,
  getTeamsForProduct,
  getTeamWorkload,
  getTicketStats,
  type TicketFilters,
} from "@/lib/queries";
import { isOverdue, relativeTime } from "@/lib/format";
import {
  Avatar,
  EmptyState,
  PageHeader,
  PriorityLabel,
  PRODUCT_STYLES,
  StatCard,
  StatusBadge,
} from "@/components/ui";

type Params = Record<string, string | string[] | undefined>;

function param(params: Params, key: string): string {
  const value = params[key];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function queryString(params: Params, overrides: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === "status" || key === "saved") continue;
    const v = Array.isArray(value) ? value[0] : value;
    if (v) search.set(key, v);
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) search.delete(key);
    else if (value) search.set(key, value);
    else search.delete(key);
  }
  const str = search.toString();
  return str ? `?${str}` : "";
}

export function TicketWorkspace({
  user,
  product,
  params,
}: {
  user: SafeUser;
  product: "TICKET" | "WORK_ORDER";
  params: Params;
}) {
  const meta = PRODUCT_META[product];
  const style = PRODUCT_STYLES[product];
  const Icon = style.icon;
  const q = param(params, "q");
  const status = param(params, "status");
  const priority = param(params, "priority");
  const building = param(params, "building");
  const team = param(params, "team");
  const category = param(params, "category");
  const assignee = param(params, "assignee");

  const filters: TicketFilters = {
    q: q || undefined,
    status: status || undefined,
    priority: priority || undefined,
    building: building || undefined,
    team: team || undefined,
    category: category || undefined,
    assignee: assignee || undefined,
  };

  const tickets = listTickets(user, product, filters);
  const stats = getTicketStats(user, product);
  const buildings = getBuildingsForUser(user);
  const teams = ["SYSTEM_ADMIN", "DISTRICT_ADMIN", "BUILDING_ADMIN"].includes(user.role) || isWorkRole(user.role)
    ? getTeamsForProduct(product)
    : [];
  const workload = getTeamWorkload();
  const routingRules = getRoutingRules(product).filter((r) => r.active);
  const canCreate = canCreateProduct(user, product);
  const isPersonal = user.role === "STAFF" || user.role === "STUDENT";
  const base = meta.href;
  const noun = product === "TICKET" ? "ticket" : "work order";
  const title = product === "TICKET" ? "Technology Tickets" : "Maintenance Work Orders";
  const description = isPersonal
    ? user.role === "STUDENT"
      ? "Technology help for your assigned devices. Every request is routed to the right specialist automatically."
      : `Requests you have submitted for ${user.building_name ?? "your building"}, plus progress updates from the team.`
    : product === "TICKET"
      ? "Devices, network, software, accounts, and classroom technology — automatically routed to the right specialists."
      : "Facilities repairs, safety issues, HVAC, grounds, and building systems across the district.";

  const activeTab = status || "all";
  const tabs = [
    { key: "all", label: "All", href: `${base}${queryString(params, { status: undefined })}` },
    { key: "open", label: "Open queue", href: `${base}${queryString(params, { status: "open" })}`, count: stats.total },
    { key: "IN_PROGRESS", label: "In progress", href: `${base}${queryString(params, { status: "IN_PROGRESS" })}`, count: stats.inProgress },
    { key: "closed", label: "Closed", href: `${base}${queryString(params, { status: "closed" })}`, count: stats.closedAll },
  ];

  const totalCategories = stats.categories.reduce((sum, c) => sum + c.count, 0) || 1;
  const topTeams = getTeamsForProduct(product)
    .map((t) => ({ ...t, open: workload[t.id] ?? 0 }))
    .sort((a, b) => b.open - a.open)
    .slice(0, 4);

  return (
    <div className="fade-in">
      <PageHeader
        kicker={product === "TICKET" ? "Technology workspace" : "Facilities workspace"}
        icon={<Icon size={13} />}
        title={title}
        description={description}
        actions={
          <>
            {isPersonal ? (
              <Link href="/my-requests" className="btn btn-secondary">
                <Users size={15} />
                Full history
              </Link>
            ) : (
              <Link
                href={isWorkRole(user.role) ? `${base}?assignee=me` : "/my-requests"}
                className="btn btn-secondary"
              >
                <Users size={15} />
                {isWorkRole(user.role) ? "Assigned to me" : "My requests"}
              </Link>
            )}
            {canCreate ? (
              <Link href={`${base}/new`} className="btn btn-primary">
                <Plus size={15} />
                New {noun}
              </Link>
            ) : null}
          </>
        }
      />

      <div className="stat-grid">
        <StatCard
          label={isPersonal ? "Active requests" : "Open queue"}
          value={stats.total}
          icon={<Inbox size={15} />}
          tint="rgba(37,99,235,0.08)"
          color="#2563eb"
          meta={
            <>
              {stats.urgent > 0 ? <span className="danger">{stats.urgent} urgent</span> : <span>No urgent items</span>}
              <span>·</span>
              <span className={stats.overdue ? "danger" : ""}>{stats.overdue} past target</span>
            </>
          }
        />
        <StatCard
          label="In progress"
          value={stats.inProgress}
          icon={<Clock3 size={15} />}
          tint="rgba(217,119,6,0.09)"
          color="#b45309"
          meta={
            <>
              <span>{stats.onHold} on hold</span>
              <span>·</span>
              <span>{stats.totalAll} all time</span>
            </>
          }
        />
        <StatCard
          label={isPersonal ? "Awaiting pickup" : "Unclaimed"}
          value={stats.unassigned}
          icon={<TriangleAlert size={15} />}
          tint="rgba(180,35,24,0.07)"
          color="#b42318"
          meta={<span>{stats.unassigned ? "Team routed · needs an owner" : "Every open item has an owner"}</span>}
        />
        <StatCard
          label="Closed recently"
          value={stats.closedRecent}
          icon={<CheckCircle2 size={15} />}
          tint="rgba(21,128,61,0.08)"
          color="#15803d"
          meta={
            <>
              <span>Last 30 days</span>
              {stats.avgResolutionDays ? <><span>·</span><span className="up">{stats.avgResolutionDays}d avg</span></> : null}
            </>
          }
        />
      </div>

      <div className="card">
        <div className="tabs">
          {tabs.map((tab) => (
            <Link key={tab.key} href={tab.href} className={`tab ${activeTab === tab.key ? "active" : ""}`}>
              {tab.label}
              {typeof tab.count === "number" && tab.count > 0 ? <span className="tab-count">{tab.count}</span> : null}
            </Link>
          ))}
        </div>
        <form className="filter-bar" action={base} method="get">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <label className="filter-search">
            <Search size={13} />
            <input name="q" defaultValue={q} placeholder={`Search ${noun}s, numbers, locations…`} aria-label="Search" />
          </label>
          <select name="priority" className="select-sm" defaultValue={priority} aria-label="Priority">
            <option value="">Any priority</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
          <select name="category" className="select-sm" defaultValue={category} aria-label="Category">
            <option value="">Any category</option>
            {TICKET_CATEGORIES[product].map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          {buildings.length > 1 ? (
            <select name="building" className="select-sm" defaultValue={building} aria-label="Building">
              <option value="">All buildings</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          ) : null}
          {teams.length ? (
            <select name="team" className="select-sm" defaultValue={team} aria-label="Team">
              <option value="">All teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          ) : null}
          {!isPersonal ? (
            <select name="assignee" className="select-sm" defaultValue={assignee} aria-label="Assignee">
              <option value="">Anyone</option>
              <option value="me">Assigned to me</option>
              <option value="unassigned">No owner</option>
            </select>
          ) : null}
          <button type="submit" className="filter-submit">Apply</button>
          {q || priority || category || building || team || assignee ? (
            <Link href={status ? `${base}?status=${status}` : base} className="filter-clear">Clear</Link>
          ) : null}
          <span className="filter-count">{tickets.length} shown</span>
        </form>

        {tickets.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{product === "TICKET" ? "Ticket" : "Work order"}</th>
                  <th>{isPersonal ? "Location" : "Submitted by"}</th>
                  {!isPersonal ? <th>Building</th> : null}
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned</th>
                  <th>Updated</th>
                  <th aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => (
                  <TicketRow
                    key={ticket.id}
                    ticket={ticket}
                    product={product}
                    isPersonal={isPersonal}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<Icon size={22} />}
            title={`No ${noun}s found`}
            text={
              q || priority || category || building || team || assignee || status
                ? "Try clearing a filter or searching for a different phrase."
                : isPersonal
                  ? `You haven't submitted a ${noun} yet. When you do, its full history will live here.`
                  : `Nothing in this queue right now. New ${noun}s will appear here automatically.`
            }
            action={
              canCreate ? (
                <Link href={`${base}/new`} className="btn btn-primary btn-sm">
                  <Plus size={14} /> Submit a {noun}
                </Link>
              ) : null
            }
          />
        )}
      </div>

      <div className="overview-grid">
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Open work by category</div>
              <div className="card-sub">A live view of where demand is concentrating</div>
            </div>
            <Link href={base} className="card-link">View all <ArrowRight size={12} /></Link>
          </div>
          <div className="card-pad">
            {stats.categories.length ? (
              <div className="category-bars">
                {stats.categories.map((cat) => (
                  <div className="category-row" key={cat.category}>
                    <span className="category-name">{cat.category}</span>
                    <span className="category-track">
                      <span
                        className="category-fill"
                        style={{ width: `${Math.max(6, (cat.count / totalCategories) * 100)}%`, background: style.color }}
                      />
                    </span>
                    <span className="category-count">{cat.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="muted small" style={{ padding: "10px 0" }}>No open requests in this view.</div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">{isPersonal ? "How routing works" : "Team queues"}</div>
              <div className="card-sub">
                {isPersonal ? "Automation behind the scenes" : "Open work assigned to each team"}
              </div>
            </div>
            {isPersonal ? <Sparkles size={15} style={{ color: style.color }} /> : <Users size={15} style={{ color: "var(--muted)" }} />}
          </div>
          <div className="card-pad">
            {isPersonal ? (
              <div className="stack" style={{ gap: 10 }}>
                <div className="notice notice-blue" style={{ fontSize: 11.5 }}>
                  <Sparkles size={14} className="notice-icon" />
                  <span>
                    Every new {noun} is matched against routing rules by building, category, priority, and keywords.
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">1. Route</span>
                  <span className="detail-value">Sent to the right team</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">2. Triage</span>
                  <span className="detail-value">A team member claims it</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">3. Resolve</span>
                  <span className="detail-value">You see every update</span>
                </div>
                <Link href="/my-requests" className="btn btn-secondary btn-sm" style={{ width: "fit-content" }}>
                  View my history <ArrowUpRight size={13} />
                </Link>
              </div>
            ) : topTeams.length ? (
              <div className="stack" style={{ gap: 9 }}>
                {topTeams.map((t) => (
                  <div key={t.id} className="between">
                    <span className="team-chip">
                      <span className="team-dot" style={{ background: t.color }} />
                      {t.name}
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span className="category-track" style={{ width: 70 }}>
                        <span
                          className="category-fill"
                          style={{ width: `${Math.min(100, (t.open / Math.max(1, topTeams[0].open)) * 100)}%`, background: t.color }}
                        />
                      </span>
                      <span className="tiny muted" style={{ width: 18, textAlign: "right" }}>{t.open}</span>
                    </span>
                  </div>
                ))}
                <div className="tiny muted" style={{ marginTop: 3 }}>
                  {routingRules.length} active routing {routingRules.length === 1 ? "rule" : "rules"} on this workspace
                </div>
              </div>
            ) : (
              <div className="muted small">No team queues available in your scope.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TicketRow({
  ticket,
  product,
  isPersonal,
}: {
  ticket: TicketWithPeople;
  product: "TICKET" | "WORK_ORDER";
  isPersonal: boolean;
}) {
  const over = isOverdue(ticket.due_at, ticket.status);
  return (
    <tr>
      <td>
        <div className="ticket-title-cell">
          <Link href={`${PRODUCT_META[product].href}/${ticket.id}`} className="ticket-title">
            {ticket.title}
          </Link>
          <div className="ticket-meta">
            <span className="ticket-number">{ticket.number}</span>
            <span>·</span>
            <span>{ticket.category}</span>
            <span>·</span>
            <span>{ticket.location}</span>
          </div>
        </div>
      </td>
      <td>
        {isPersonal ? (
          <div className="ticket-meta" style={{ margin: 0 }}>{ticket.location}</div>
        ) : (
          <div className="requester-cell">
            <Avatar name={ticket.requester_name} color={ticket.requester_color} size="sm" />
            <div>
              <div className="requester-name">{ticket.requester_name}</div>
              <div className="requester-sub">{ROLE_META[ticket.requester_role].short}</div>
            </div>
          </div>
        )}
      </td>
      {!isPersonal ? (
        <td>
          <span className="team-chip">{ticket.building_code}</span>
        </td>
      ) : null}
      <td><PriorityLabel priority={ticket.priority} /></td>
      <td><StatusBadge status={ticket.status} /></td>
      <td>
        {ticket.assignee_name ? (
          <div className="requester-cell">
            <Avatar name={ticket.assignee_name} color={ticket.assignee_color ?? "#64748b"} size="xs" />
            <div>
              <div className="requester-name" style={{ fontSize: 11.5 }}>{ticket.assignee_name}</div>
              <div className="requester-sub">{ticket.team_name ?? "Staff"}</div>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {ticket.team_name ? (
              <span className="team-chip">
                <span className="team-dot" style={{ background: ticket.team_color ?? "#94a3b8" }} />
                {ticket.team_name}
              </span>
            ) : (
              <span className="assignee-empty">Needs triage</span>
            )}
            <span className="tiny muted">Team queue</span>
          </div>
        )}
      </td>
      <td>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span className="small" style={{ color: "var(--ink-soft)" }}>{relativeTime(ticket.updated_at)}</span>
          {over ? <span className="badge badge-red" style={{ height: 17, fontSize: 9 }}>Past SLA</span> : null}
          {!over && ticket.comment_count > 0 ? (
            <span className="tiny muted">{ticket.comment_count} {ticket.comment_count === 1 ? "note" : "notes"}</span>
          ) : null}
        </div>
      </td>
      <td>
        <Link href={`${PRODUCT_META[product].href}/${ticket.id}`} className="table-action" aria-label="Open request">
          <ArrowUpRight size={15} />
        </Link>
      </td>
    </tr>
  );
}
