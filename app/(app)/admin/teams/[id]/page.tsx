import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Layers, Trash2, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAdminUsers, getTeamById, getTeamRoster } from "@/lib/queries";
import { teamProductsLabel } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { TeamForm } from "@/components/admin/team-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { deleteTeamAction } from "@/lib/actions/admin";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminTeamDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const team = getTeamById(id);
  if (!team) notFound();
  const roster = getTeamRoster(id);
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
        <span>{team.name}</span>
      </div>

      <div className="detail-head">
        <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
          <span className="team-mark" style={{ background: team.color, width: 48, height: 48, borderRadius: 13, fontSize: 18 }}>
            {team.name.charAt(0)}
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="page-kicker"><Layers size={12} /> Team configuration</div>
            <h1 className="page-title" style={{ fontSize: 30 }}>{team.name}</h1>
            <div className="detail-meta" style={{ marginTop: 6 }}>
              <span className="badge badge-outline">{teamProductsLabel(team.product)}</span>
              <span className="badge badge-outline"><Users size={11} /> {roster.length} members</span>
            </div>
          </div>
        </div>
        <div className="page-actions">
          <ConfirmSubmit
            action={deleteTeamAction}
            hiddenName="teamId"
            hiddenValue={team.id}
            confirmText={`Delete team “${team.name}”? Existing assignments will be unassigned, and routing rules that target this team will be removed. This cannot be undone.`}
            className="btn btn-danger"
          >
            <Trash2 size={15} /> Delete team
          </ConfirmSubmit>
          <Link href="/admin/teams" className="btn btn-secondary"><ArrowLeft size={15} /> All teams</Link>
        </div>
      </div>

      <TeamForm
        mode="edit"
        team={team}
        members={members}
        selectedIds={roster.map((m) => m.id)}
        saved={query.saved === "1"}
        created={query.created === "1"}
      />
    </div>
  );
}
