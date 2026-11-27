import Link from "next/link";
import { ArrowRight, Layers, Plus, Users, Workflow } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getTeamsWithMembers } from "@/lib/queries";
import { ROLE_META } from "@/lib/types";
import { PageHeader, StatCard } from "@/components/ui";
import { TeamCard } from "@/components/admin/team-card";

export const metadata = { title: "Teams · CampusDesk" };

export default async function AdminTeamsPage() {
  await requireUser();
  const teams = getTeamsWithMembers();
  const totalMembers = new Set(teams.flatMap((t) => t.members.map((m) => m.id))).size;
  const openItems = teams.reduce((sum, team) => sum + team.open_items, 0);

  return (
    <div>
      <PageHeader
        kicker="Coverage & assignment"
        icon={<Layers size={13} />}
        title="Teams"
        description="Build the crews that own work. Teams can be assigned to tickets, work orders, and events, and used as automation targets."
        actions={<Link href="/admin/teams/new" className="btn btn-primary"><Plus size={15} /> Create team</Link>}
      />

      <div className="stat-grid">
        <StatCard label="Teams" value={teams.length} icon={<Layers size={15} />} tint="rgba(13,107,84,0.07)" color="#0d6b54" meta={<span>Across all products</span>} />
        <StatCard label="Team members" value={totalMembers} icon={<Users size={15} />} tint="rgba(37,99,235,0.08)" color="#2563eb" meta={<span>{teams.filter((t) => t.members.length).length} staffed teams</span>} />
        <StatCard label="Open team work" value={openItems} icon={<Workflow size={15} />} tint="rgba(217,119,6,0.09)" color="#b45309" meta={<span>Assigned and in queue</span>} />
        <StatCard label="Unassigned teams" value={teams.filter((t) => !t.members.length).length} icon={<Users size={15} />} tint="rgba(180,35,24,0.07)" color="#b42318" meta={<span>No members yet</span>} />
      </div>

      <div className="team-grid">
        {teams.map((team) => (
          <TeamCard key={team.id} team={team} />
        ))}
      </div>

      <div className="notice notice-blue" style={{ marginTop: 16 }}>
        <Workflow size={15} className="notice-icon" />
        <span>
          Teams are used in two places: manual assignment on a request, and automated routing rules. A team
          scoped to &ldquo;Tickets + Work orders&rdquo; appears in both assignment menus.
        </span>
      </div>
    </div>
  );
}
