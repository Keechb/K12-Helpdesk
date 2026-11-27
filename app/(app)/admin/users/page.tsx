import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileUp,
  KeyRound,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  Wrench,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAdminUsers, getBuildings } from "@/lib/queries";
import { PRODUCT_META, ROLE_META, ROLES, isWorkRole, type Role } from "@/lib/types";
import { Avatar, PageHeader } from "@/components/ui";
import { LocationFilterSelect } from "@/components/admin/location-filter-select";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export const metadata = { title: "Users & Permissions · CampusDesk" };

export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const params = await searchParams;
  const role = first(params.role);
  const location = first(params.location);
  const q = first(params.q);
  const all = getAdminUsers();
  const buildings = getBuildings();

  const locationUsers = location
    ? all.filter((user) => user.building_id === location || (user.buildings ?? []).includes(location))
    : all;

  const filtered = locationUsers.filter((user) => {
    if (role && !user.roles.includes(role as Role)) return false;
    if (q) {
      const haystack = `${user.name} ${user.email} ${user.title} ${user.building_name ?? ""}`.toLowerCase();
      if (!haystack.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const roleCounts: Record<string, number> = Object.fromEntries(ROLES.map((r) => [r, all.filter((u) => u.roles.includes(r)).length]));
  const locationRoleCounts: Record<string, number> = Object.fromEntries(
    ROLES.map((r) => [r, locationUsers.filter((u) => u.roles.includes(r)).length])
  );
  const itStaff = all.filter((u) => u.roles.some((r) => ["IT_ADMIN", "IT_TECHNICIAN"].includes(r))).length;
  const maintenanceStaff = all.filter((u) =>
    u.roles.some((r) => ["MAINTENANCE_TECHNICIAN", "CUSTODIAN", "MECHANIC", "GROUNDSKEEPER"].includes(r))
  ).length;

  function link(overrides: Record<string, string | undefined>) {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (role) search.set("role", role);
    if (location) search.set("location", location);
    for (const [key, value] of Object.entries(overrides)) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    const str = search.toString();
    return `/admin/users${str ? `?${str}` : ""}`;
  }

  return (
    <div>
      <PageHeader
        kicker="Access control"
        icon={<Users size={13} />}
        title="Users & permissions"
        description="Assign roles, scope users to buildings, and configure exactly which products and campuses each IT or maintenance staff member can cover."
        actions={
          <>
            <Link href="/admin/users/import" className="btn btn-secondary"><FileUp size={15} /> Import users</Link>
            <Link href="/admin/users/new" className="btn btn-primary"><UserPlus size={15} /> Add user</Link>
          </>
        }
      />

      <div className="stat-grid">
        <div className="stat-card" style={{ ["--stat-tint" as string]: "rgba(37,99,235,0.07)", ["--stat-color" as string]: "#2563eb" }}>
          <div className="stat-head"><span className="stat-label">All users</span><span className="stat-icon"><Users size={15} /></span></div>
          <div className="stat-value">{all.length}</div>
          <div className="stat-meta"><span>{all.filter((u) => u.active).length} active accounts</span></div>
        </div>
        <div className="stat-card" style={{ ["--stat-tint" as string]: "rgba(14,116,144,0.08)", ["--stat-color" as string]: "#0e7490" }}>
          <div className="stat-head"><span className="stat-label">IT staff</span><span className="stat-icon"><KeyRound size={15} /></span></div>
          <div className="stat-value">{itStaff}</div>
          <div className="stat-meta"><span>{roleCounts.IT_ADMIN} IT admins · {roleCounts.IT_TECHNICIAN} IT technicians</span></div>
        </div>
        <div className="stat-card" style={{ ["--stat-tint" as string]: "rgba(217,119,6,0.08)", ["--stat-color" as string]: "#b45309" }}>
          <div className="stat-head"><span className="stat-label">Maintenance staff</span><span className="stat-icon"><Wrench size={15} /></span></div>
          <div className="stat-value">{maintenanceStaff}</div>
          <div className="stat-meta"><span>Mechanics, custodians, grounds & maintenance</span></div>
        </div>
        <div className="stat-card" style={{ ["--stat-tint" as string]: "rgba(124,58,237,0.08)", ["--stat-color" as string]: "#7c3aed" }}>
          <div className="stat-head"><span className="stat-label">Staff & students</span><span className="stat-icon"><CheckCircle2 size={15} /></span></div>
          <div className="stat-value">{roleCounts.STAFF + roleCounts.STUDENT}</div>
          <div className="stat-meta"><span>{roleCounts.STAFF} staff · {roleCounts.STUDENT} students</span></div>
        </div>
      </div>

      <div className="card">
        <div className="tabs">
          <Link href={link({ role: undefined })} className={`tab ${!role ? "active" : ""}`}>
            All <span className="tab-count">{locationUsers.length}</span>
          </Link>
          {ROLES.map((r) => (
            <Link key={r} href={link({ role: r })} className={`tab ${role === r ? "active" : ""}`}>
              {ROLE_META[r].label}
              <span className="tab-count">{locationRoleCounts[r]}</span>
            </Link>
          ))}
        </div>
        <form className="filter-bar" action="/admin/users" method="get">
          {role ? <input type="hidden" name="role" value={role} /> : null}
          <label className="filter-search">
            <Search size={13} />
            <input name="q" defaultValue={q} placeholder="Search name, email, title, building…" />
          </label>
          <LocationFilterSelect buildings={buildings} value={location} />
          <button type="submit" className="filter-submit">Search</button>
          {q || location ? (
            <Link href={link({ q: undefined, location: undefined })} className="filter-clear">Clear</Link>
          ) : null}
          <span className="filter-count">
            {location ? `${filtered.length} of ${all.length} users` : `${filtered.length} users`}
          </span>
        </form>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Scope</th>
                <th>Access configured</th>
                <th>Open assigned</th>
                <th>Status</th>
                <th aria-label="Edit" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="user-cell">
                      <Avatar name={user.name} color={user.avatar_color} size="sm" />
                      <div>
                        <div className="user-cell-name">{user.name}</div>
                        <div className="user-cell-email">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="member-chips">
                      {user.roles.map((role) => (
                        <span key={role} className={`badge badge-${ROLE_META[role].tone}`}>{ROLE_META[role].label}</span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                      <span className="small">
                        {user.roles.some((role) => ["SYSTEM_ADMIN", "DISTRICT_ADMIN", "IT_ADMIN"].includes(role))
                          ? "District-wide"
                          : user.building_name ?? "—"}
                      </span>
                      <span className="tiny muted">{user.title || "No title"}</span>
                    </div>
                  </td>
                  <td>
                    {user.roles.some((role) => ["SYSTEM_ADMIN", "DISTRICT_ADMIN", "BUILDING_ADMIN"].includes(role)) ? (
                      <div className="member-chips">
                        <span className="badge badge-blue" style={{ height: 18, fontSize: 8.5 }}>All products</span>
                        {user.team_names ? <span className="tiny muted">{user.team_names}</span> : null}
                      </div>
                    ) : user.roles.some((role) => isWorkRole(role)) ? (
                      <div className="member-chips">
                        {(user.products ?? []).length ? (
                          (user.products ?? []).map((product) => (
                            <span key={product} className={`badge badge-${PRODUCT_META[product].tone}`} style={{ height: 18, fontSize: 8.5 }}>
                              {PRODUCT_META[product].singular}
                            </span>
                          ))
                        ) : (
                          <span className="badge badge-red" style={{ height: 18, fontSize: 8.5 }}>No products</span>
                        )}
                        {user.team_names ? <span className="tiny muted">{user.team_names}</span> : null}
                      </div>
                    ) : (
                      <span className="tiny muted">{user.team_names || "—"}</span>
                    )}
                  </td>
                  <td>
                    <span className="small">{user.open_assigned} open</span>
                  </td>
                  <td>
                    {user.active ? (
                      <span className="badge badge-green"><span className="badge-dot" /> Active</span>
                    ) : (
                      <span className="badge badge-gray">Inactive</span>
                    )}
                  </td>
                  <td>
                    <Link href={`/admin/users/${user.id}`} className="table-action"><ArrowRight size={15} /></Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length ? (
          <div className="empty-state">
            <div className="empty-icon"><Search size={20} /></div>
            <div className="empty-title">No users match</div>
            <p className="empty-text">Try a different search, role, or location filter.</p>
          </div>
        ) : null}
      </div>

      <div className="notice notice-blue" style={{ marginTop: 16 }}>
        <ShieldCheck size={15} className="notice-icon" />
        <span>
          IT and maintenance permissions are enforced across every workspace. IT and maintenance staff only see requests for
          their assigned products <em>and</em> buildings, plus anything directly assigned to them.
        </span>
      </div>
    </div>
  );
}
