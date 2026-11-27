import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  DoorOpen,
  FileUp,
  Globe2,
  Mail,
  MapPin,
  Phone,
  Ticket,
  Trash2,
  Users,
  Wrench,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getBuildingById,
  getBuildingEntrances,
  getBuildingLocations,
  getBuildingUsers,
  getBuildingsWithStats,
} from "@/lib/queries";
import { ROLE_META } from "@/lib/types";
import { Avatar, PageHeader } from "@/components/ui";
import { BuildingForm } from "@/components/admin/building-form";
import { EntranceForm } from "@/components/admin/entrance-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { deleteEntranceAction } from "@/lib/actions/admin";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function EditBuildingPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const building = getBuildingById(id);
  if (!building) notFound();
  const stats = getBuildingsWithStats().find((b) => b.id === id);
  const entrances = getBuildingEntrances(building.id);
  const locations = getBuildingLocations(building.id);
  const users = getBuildingUsers(building.id);

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/admin/buildings">Buildings</Link>
        <span>/</span>
        <span>{building.name}</span>
      </div>
      <PageHeader
        kicker="District structure"
        icon={<Building2 size={13} />}
        title={building.name}
        description={`${building.type} · ${building.address} · ${building.phone}`}
        actions={
          <>
            <Link href="/admin/buildings/import-locations" className="btn btn-secondary">
              <FileUp size={15} /> Import locations
            </Link>
            <Link href="/admin/buildings" className="btn btn-secondary"><ArrowLeft size={15} /> All buildings</Link>
          </>
        }
      />

      {query.saved === "1" || query.entrance_added === "1" || query.entrance_removed === "1" ? (
        <div className="notice notice-green" style={{ marginBottom: 14 }}>
          <Building2 size={15} className="notice-icon" />
          <span>
            {query.entrance_added === "1"
              ? "Entrance added."
              : query.entrance_removed === "1"
                ? "Entrance removed."
                : "Building details saved."}
          </span>
        </div>
      ) : null}

      {building.website_url ? (
        <div className="building-links">
          <a href={building.website_url} target="_blank" rel="noreferrer" className="building-link">
            <Globe2 size={14} />
            Location website
            <ArrowUpRight size={12} />
          </a>
        </div>
      ) : null}

      {stats ? (
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-head"><span className="stat-label">Open tickets</span><span className="stat-icon"><Ticket size={15} /></span></div>
            <div className="stat-value">{stats.open_tickets}</div>
            <div className="stat-meta"><span>Technology queue</span></div>
          </div>
          <div className="stat-card">
            <div className="stat-head"><span className="stat-label">Open work orders</span><span className="stat-icon"><Wrench size={15} /></span></div>
            <div className="stat-value">{stats.open_work_orders}</div>
            <div className="stat-meta"><span>Facilities queue</span></div>
          </div>
          <div className="stat-card">
            <div className="stat-head"><span className="stat-label">Upcoming events</span><span className="stat-icon"><CalendarDays size={15} /></span></div>
            <div className="stat-value">{stats.upcoming_events}</div>
            <div className="stat-meta"><span>Approved & pending</span></div>
          </div>
          <div className="stat-card">
            <div className="stat-head"><span className="stat-label">Building users</span><span className="stat-icon"><Users size={15} /></span></div>
            <div className="stat-value">{users.length}</div>
            <div className="stat-meta"><span>Students excluded</span></div>
          </div>
        </div>
      ) : null}

      <BuildingForm mode="edit" building={building} />

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">Building entrances</div>
            <div className="card-sub">Entrances and access points that can be selected on tickets and work orders</div>
          </div>
          <span className="badge badge-outline"><DoorOpen size={11} /> {entrances.length} configured</span>
        </div>
        <div className="card-pad">
          <EntranceForm buildingId={building.id} />
          {entrances.length ? (
            <div className="entrance-list">
              {entrances.map((entrance) => (
                <div className="entrance-row" key={entrance.id}>
                  <span className="entrance-icon"><DoorOpen size={14} /></span>
                  <div className="entrance-main">
                    <div className="entrance-name">{entrance.name}</div>
                    <div className="entrance-desc">{entrance.description || "No description"}</div>
                  </div>
                  <span className="tiny muted mono">#{entrance.sort_order}</span>
                  <ConfirmSubmit
                    action={deleteEntranceAction}
                    hiddenName="entranceId"
                    hiddenValue={entrance.id}
                    confirmText={`Remove “${entrance.name}” from this building? Existing tickets will keep the entrance name.`}
                    className="table-action"
                  >
                    <Trash2 size={14} />
                  </ConfirmSubmit>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: "26px 16px" }}>
              <div className="empty-icon"><DoorOpen size={20} /></div>
              <div className="empty-title">No entrances yet</div>
              <p className="empty-text">Add main, bus, gym, or other access points for this building.</p>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">Building locations</div>
            <div className="card-sub">Imported room numbers, alternate names, and floors</div>
          </div>
          <span className="badge badge-outline"><MapPin size={11} /> {locations.length} rooms</span>
        </div>
        {locations.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Room #</th>
                  <th>Alternate location name</th>
                  <th>Floor</th>
                </tr>
              </thead>
              <tbody>
                {locations.map((location) => (
                  <tr key={location.id}>
                    <td><span className="mono small strong">{location.room_number}</span></td>
                    <td><span className="small">{location.alternate_name || "—"}</span></td>
                    <td><span className="badge badge-outline">{location.floor}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state" style={{ padding: "30px 16px" }}>
            <div className="empty-icon"><MapPin size={20} /></div>
            <div className="empty-title">No locations imported</div>
            <p className="empty-text">Import a CSV to add room numbers, alternate names, and floors for this building.</p>
            <Link href="/admin/buildings/import-locations" className="btn btn-primary btn-sm">
              <FileUp size={14} /> Import locations
            </Link>
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">Building users</div>
            <div className="card-sub">Home-building users and staff with coverage, highest roles first · students excluded</div>
          </div>
          <span className="badge badge-outline"><Users size={11} /> {users.length} people</span>
        </div>
        {users.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Roles</th>
                  <th>Title</th>
                  <th>Association</th>
                  <th>Contact</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="user-cell">
                        <Avatar name={user.name} color={user.avatar_color} size="sm" />
                        <div>
                          <div className="user-cell-name">{user.name}</div>
                          <div className="user-cell-email">{user.building_name ?? "No home building"}</div>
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
                    <td><span className="small">{user.title || "—"}</span></td>
                    <td>
                      <span className={`badge badge-${user.association === "Home building" ? "green" : "blue"}`}>
                        {user.association}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <span className="tiny" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <Mail size={10} /> {user.email}
                        </span>
                        {user.phone ? (
                          <span className="tiny muted" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <Phone size={10} /> {user.phone}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      {user.active ? <span className="badge badge-green"><span className="badge-dot" /> Active</span> : <span className="badge badge-gray">Inactive</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state" style={{ padding: "30px 16px" }}>
            <div className="empty-icon"><Users size={20} /></div>
            <div className="empty-title">No building users</div>
            <p className="empty-text">Assign staff to this building or give IT/maintenance staff building coverage.</p>
          </div>
        )}
      </div>
    </div>
  );
}
