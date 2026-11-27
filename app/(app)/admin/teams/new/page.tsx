import Link from "next/link";
import { ArrowLeft, Layers, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAdminUsers } from "@/lib/queries";
import { PageHeader } from "@/components/ui";
import { TeamForm } from "@/components/admin/team-form";

export const metadata = { title: "Create Team · CampusDesk" };

export default async function NewTeamPage() {
  await requireUser();
  const users = getAdminUsers().filter((u) => u.active);
  const members = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    title: u.title || "No title",
    avatar_color: u.avatar_color,
  }));

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/admin">Admin</Link>
        <span>/</span>
        <Link href="/admin/teams">Teams</Link>
        <span>/</span>
        <span>New team</span>
      </div>
      <PageHeader
        kicker="Coverage & assignment"
        icon={<Layers size={13} />}
        title="Create a team"
        description="Give the team a name, choose what product it supports, then add the people who should receive its work."
        actions={<Link href="/admin/teams" className="btn btn-secondary"><ArrowLeft size={15} /> Back to teams</Link>}
      />
      <TeamForm mode="create" members={members} selectedIds={[]} />
    </div>
  );
}
