import Link from "next/link";
import { ArrowUpRight, Building2, CalendarDays, FileUp, Plus, Ticket, Wrench } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getBuildingsWithStats, getConfiguredDistrictName } from "@/lib/queries";
import { PageHeader, PRODUCT_STYLES, StatCard } from "@/components/ui";

export const metadata = { title: "Buildings · CampusDesk" };

export default async function AdminBuildingsPage() {
  await requireUser();
  const buildings = getBuildingsWithStats();
  const tickets = buildings.reduce((sum, b) => sum + b.open_tickets, 0);
  const workOrders = buildings.reduce((sum, b) => sum + b.open_work_orders, 0);
  const events = buildings.reduce((sum, b) => sum + b.upcoming_events, 0);

  return (
    <div>
      <PageHeader
        kicker="District structure"
        icon={<Building2 size={13} />}
        title="Buildings"
        description="Campuses define who sees what. Each building has its own admin, staff, students, request queues, and event calendar."
        actions={
          <>
            <Link href="/admin/buildings/import-locations" className="btn btn-secondary">
              <FileUp size={15} /> Import locations
            </Link>
            <Link href="/admin/buildings/new" className="btn btn-primary"><Plus size={15} /> Add building</Link>
          </>
        }
      />

      <div className="stat-grid">
        <StatCard label="Campuses" value={buildings.length} icon={<Building2 size={15} />} tint="rgba(13,107,84,0.07)" color="#0d6b54" meta={<span>In {getConfiguredDistrictName()}</span>} />
        <StatCard label="Open tickets" value={tickets} icon={<Ticket size={15} />} tint="rgba(21,128,61,0.08)" color={PRODUCT_STYLES.TICKET.color} meta={<span>Across all buildings</span>} />
        <StatCard label="Open work orders" value={workOrders} icon={<Wrench size={15} />} tint="rgba(37,99,235,0.08)" color={PRODUCT_STYLES.WORK_ORDER.color} meta={<span>Facilities demand</span>} />
        <StatCard label="Upcoming events" value={events} icon={<CalendarDays size={15} />} tint="rgba(194,65,12,0.09)" color={PRODUCT_STYLES.EVENT.color} meta={<span>Approved & pending</span>} />
      </div>

      <div className="grid-2">
        {buildings.map((building) => (
          <Link href={`/admin/buildings/${building.id}`} key={building.id} className="team-card">
            <div className="team-card-head">
              <span className="team-mark" style={{ background: "#0d6b54" }}>{building.code}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="team-name">{building.name}</div>
                <div className="team-desc">{building.type} · {building.address}</div>
              </div>
              <ArrowUpRight size={15} style={{ color: "var(--muted-light)", flex: "none" }} />
            </div>

            <div className="team-stats" style={{ flexWrap: "wrap" }}>
              <span className="team-stat"><strong>{building.open_tickets}</strong> tickets</span>
              <span className="team-stat"><strong>{building.open_work_orders}</strong> work orders</span>
              <span className="team-stat"><strong>{building.upcoming_events}</strong> events</span>
            </div>

            <div className="team-footer">
              <span className="tiny muted">Admin: {building.admins}</span>
              <span className="badge badge-outline" style={{ fontSize: 9.5 }}>{building.code}</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="notice notice-blue" style={{ marginTop: 16 }}>
        <Building2 size={15} className="notice-icon" />
        <span>
          Adding a building makes it available for request submission, event scheduling, IT and maintenance coverage,
          and building-specific routing rules. Assign at least one building admin after creating a campus.
        </span>
      </div>
    </div>
  );
}
