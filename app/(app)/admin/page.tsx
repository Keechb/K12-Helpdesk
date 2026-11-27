import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Compass,
  Layers,
  LayoutTemplate,
  Route,
  ShieldCheck,
  Ticket,
  Users,
  Workflow,
  Wrench,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getAdminOverview,
  getBuildingsWithStats,
  getOnboardingProgress,
  getRoutingRules,
  getTeamsWithMembers,
} from "@/lib/queries";
import { PRODUCT_META, teamProductsLabel } from "@/lib/types";
import { Avatar, PageHeader, PRODUCT_STYLES, StatCard } from "@/components/ui";
import { TeamCard } from "@/components/admin/team-card";

export const metadata = { title: "Admin Overview · CampusDesk" };

export default async function AdminOverviewPage() {
  const user = await requireUser();
  const onboarding = getOnboardingProgress(user.id);
  const onboardingComplete =
    Boolean(user.onboarding_completed_at) ||
    [onboarding.people, onboarding.locations, onboarding.permissions, onboarding.teams, onboarding.templates].every(
      (count) => count > 0
    );
  const onboardingSteps = [onboarding.people, onboarding.locations, onboarding.permissions, onboarding.teams, onboarding.templates].filter(
    (count) => count > 0
  ).length;
  const overview = getAdminOverview();
  const teams = getTeamsWithMembers().sort((a, b) => b.open_items - a.open_items);
  const rules = getRoutingRules();
  const buildings = getBuildingsWithStats();
  const activeRules = rules.filter((r) => r.active);

  return (
    <div>
      <PageHeader
        kicker="System administration"
        icon={<ShieldCheck size={13} />}
        title="Admin console"
        description="Manage people, coverage, teams, and the automation that keeps every request moving."
        actions={
          <>
            <Link href="/admin/users/new" className="btn btn-secondary"><Users size={15} /> Add user</Link>
            <Link href="/admin/routing/new" className="btn btn-primary"><Workflow size={15} /> New routing rule</Link>
          </>
        }
      />

      {!onboardingComplete ? (
        <div className="notice notice-blue" style={{ marginBottom: 16 }}>
          <Compass size={16} className="notice-icon" />
          <div style={{ flex: 1 }}>
            <strong>Finish setting up CampusDesk.</strong> {onboardingSteps} of 5 setup tasks are complete.
            Import people and locations, review permissions, create teams, and add ticket templates.
          </div>
          <Link href="/admin/getting-started" className="btn btn-secondary btn-sm">
            Open guide <ArrowRight size={13} />
          </Link>
        </div>
      ) : null}

      <div className="stat-grid">
        <StatCard
          label="Active users"
          value={overview.users}
          icon={<Users size={15} />}
          tint="rgba(37,99,235,0.08)"
          color="#2563eb"
          meta={<span>{overview.techs} IT & maintenance staff</span>}
        />
        <StatCard
          label="Open requests"
          value={overview.openTickets}
          icon={<Ticket size={15} />}
          tint="rgba(217,119,6,0.09)"
          color="#b45309"
          meta={<span>Across tickets & work orders</span>}
        />
        <StatCard
          label="Active routing rules"
          value={overview.rules}
          icon={<Route size={15} />}
          tint="rgba(13,107,84,0.08)"
          color="#0d6b54"
          meta={<span>{overview.routedThisMonth} routed this month</span>}
        />
        <StatCard
          label="Events awaiting review"
          value={overview.pendingEvents}
          icon={<CalendarDays size={15} />}
          tint="rgba(194,65,12,0.09)"
          color={PRODUCT_STYLES.EVENT.color}
          meta={<span>{overview.buildings} buildings · {overview.teams} teams</span>}
        />
      </div>

      <div className="admin-nav-grid">
        {[
          { href: "/admin/getting-started", title: "Getting started", sub: "A guided checklist for the first week of setup", icon: Compass },
          { href: "/admin/users", title: "Users & permissions", sub: "Roles, buildings, and IT or maintenance product access", icon: Users },
          { href: "/admin/teams", title: "Teams", sub: "Build crews, add members, and scope queues", icon: Layers },
          { href: "/admin/routing", title: "Routing rules", sub: "Automate assignment by building, category, and priority", icon: Workflow },
          { href: "/admin/templates", title: "Ticket templates", sub: "Pre-fill common requests for faster submissions", icon: LayoutTemplate },
          { href: "/admin/buildings", title: "Buildings", sub: "Campuses, coverage, and request load", icon: Building2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link href={item.href} key={item.href} className="admin-nav-card">
              <span className="admin-nav-icon"><Icon size={16} /></span>
              <span className="admin-nav-title">{item.title}</span>
              <span className="admin-nav-sub">{item.sub}</span>
            </Link>
          );
        })}
      </div>

      <div className="overview-grid" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Team workload</div>
              <div className="card-sub">Open items currently assigned to each team</div>
            </div>
            <Link href="/admin/teams" className="card-link">Manage teams <ArrowRight size={12} /></Link>
          </div>
          <div className="card-pad">
            <div className="category-bars">
              {teams.map((team) => {
                const max = Math.max(...teams.map((t) => t.open_items), 1);
                return (
                  <Link
                    href={`/admin/teams/${team.id}`}
                    key={team.id}
                    className="category-row"
                    style={{ gridTemplateColumns: "170px 1fr 34px", textDecoration: "none" }}
                  >
                    <span className="team-chip" style={{ overflow: "hidden" }}>
                      <span className="team-dot" style={{ background: team.color }} />
                      <span className="truncate">{team.name}</span>
                    </span>
                    <span className="category-track">
                      <span className="category-fill" style={{ width: `${Math.max(4, (team.open_items / max) * 100)}%`, background: team.color }} />
                    </span>
                    <span className="category-count">{team.open_items}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Routing coverage</div>
              <div className="card-sub">{activeRules.length} active rules across both products</div>
            </div>
            <Route size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            <div className="stack" style={{ gap: 8 }}>
              {rules.slice(0, 7).map((rule) => (
                <div key={rule.id} className="between" style={{ gap: 8 }}>
                  <span className="row" style={{ gap: 7, minWidth: 0 }}>
                    <span className="rule-order" style={{ width: 23, height: 23, marginTop: 0 }}>{rule.sort_order}</span>
                    <span style={{ minWidth: 0 }}>
                      <span className="small strong" style={{ display: "block" }}>{rule.name}</span>
                      <span className="tiny muted" style={{ display: "block" }}>{rule.target_team_name}</span>
                    </span>
                  </span>
                  <span className={`badge badge-${rule.product === "TICKET" ? "blue" : "amber"}`} style={{ height: 18, fontSize: 8.5 }}>
                    {PRODUCT_META[rule.product].singular}
                  </span>
                </div>
              ))}
            </div>
            <Link href="/admin/routing" className="btn btn-secondary btn-sm" style={{ marginTop: 13, width: "fit-content" }}>
              <Workflow size={13} /> Open routing rules
            </Link>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">Building snapshot</div>
            <div className="card-sub">Live demand and coverage across the district</div>
          </div>
          <Link href="/admin/buildings" className="card-link">Manage buildings <ArrowRight size={12} /></Link>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Building</th>
                <th>Type</th>
                <th>Open tickets</th>
                <th>Open work orders</th>
                <th>Upcoming events</th>
                <th>Building admin</th>
                <th aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {buildings.map((building) => (
                <tr key={building.id}>
                  <td>
                    <div className="user-cell">
                      <span className="avatar avatar-sm" style={{ background: "#0d6b54" }}>{building.code.slice(0, 2)}</span>
                      <div>
                        <div className="user-cell-name">{building.name}</div>
                        <div className="user-cell-email">{building.address}</div>
                      </div>
                    </div>
                  </td>
                  <td><span className="small">{building.type}</span></td>
                  <td>
                    <span className={`badge badge-${building.open_tickets > 0 ? "green" : "gray"}`}>
                      <Ticket size={10} /> {building.open_tickets}
                    </span>
                  </td>
                  <td>
                    <span className={`badge badge-${building.open_work_orders > 0 ? "blue" : "gray"}`}>
                      <Wrench size={10} /> {building.open_work_orders}
                    </span>
                  </td>
                  <td>
                    <span className={`badge badge-${building.upcoming_events > 0 ? "orange" : "gray"}`}>
                      <CalendarDays size={10} /> {building.upcoming_events}
                    </span>
                  </td>
                  <td><span className="small">{building.admins}</span></td>
                  <td>
                    <Link href={`/admin/buildings/${building.id}`} className="table-action"><ArrowRight size={15} /></Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">Teams at a glance</div>
            <div className="card-sub">Assignable crews and their current scope</div>
          </div>
          <span className="badge badge-outline">{teams.length} teams</span>
        </div>
        <div className="card-pad">
          <div className="team-grid">
            {teams.slice(0, 4).map((team) => (
              <TeamCard key={team.id} team={team} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
