import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAdminUserById, getBuildings, getUserTeams } from "@/lib/queries";
import { ROLE_META } from "@/lib/types";
import { Avatar, PageHeader } from "@/components/ui";
import { UserForm } from "@/components/admin/user-form";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminUserDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const user = getAdminUserById(id);
  if (!user) notFound();
  const buildings = getBuildings();
  const teams = getUserTeams(user.id);

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/admin">Admin</Link>
        <span>/</span>
        <Link href="/admin/users">Users</Link>
        <span>/</span>
        <span>{user.name}</span>
      </div>

      <div className="detail-head">
        <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
          <Avatar name={user.name} color={user.avatar_color} size="lg" />
          <div style={{ minWidth: 0 }}>
            <div className="page-kicker"><ShieldCheck size={12} /> Access configuration</div>
            <h1 className="page-title" style={{ fontSize: 30 }}>{user.name}</h1>
            <div className="detail-meta" style={{ marginTop: 6 }}>
              {user.roles.map((role) => (
                <span key={role} className={`badge badge-${ROLE_META[role].tone}`}>{ROLE_META[role].label}</span>
              ))}
              <span className="badge badge-outline">{user.email}</span>
              {user.building_name ? <span className="badge badge-outline">{user.building_name}</span> : null}
              {user.active ? <span className="badge badge-green"><span className="badge-dot" /> Active</span> : <span className="badge badge-gray">Inactive</span>}
            </div>
          </div>
        </div>
        <Link href="/admin/users" className="btn btn-secondary"><ArrowLeft size={15} /> All users</Link>
      </div>

      <UserForm
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          roles: user.roles,
          title: user.title,
          phone: user.phone,
          active: user.active,
          building_id: user.building_id,
          products: user.products ?? [],
          buildings: user.buildings ?? [],
          avatar_color: user.avatar_color,
        }}
        buildings={buildings}
        teams={teams}
        saved={query.saved === "1"}
        created={query.created === "1"}
      />
    </div>
  );
}
