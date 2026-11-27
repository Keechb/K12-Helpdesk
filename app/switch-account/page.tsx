import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import { DemoDirectory, type DirectoryUser } from "@/components/demo-directory";
import type { Role } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Demo Accounts · CampusDesk" };

export default async function SwitchAccountPage() {
  if (!isDemoMode()) notFound();

  const current = await getCurrentUser();
  const db = getDb();

  const users = db.prepare(
    `SELECT u.id, u.name, u.email, u.role, u.title, u.building_id, u.avatar_color,
      b.name AS building_name, b.code AS building_code
     FROM users u JOIN buildings b ON b.id = u.building_id
     WHERE u.active = 1
     ORDER BY b.name, u.name`
  ).all() as (DirectoryUser & { building_code: string })[];

  const roleRows = db.prepare("SELECT user_id, role FROM user_roles").all() as { user_id: string; role: Role }[];
  const roleMap = new Map<string, Role[]>();
  for (const row of roleRows) {
    roleMap.set(row.user_id, [...(roleMap.get(row.user_id) ?? []), row.role]);
  }

  const buildings = db.prepare("SELECT id, name, code FROM buildings ORDER BY name").all() as {
    id: string;
    name: string;
    code: string;
  }[];

  return (
    <DemoDirectory
      users={users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role as Role,
        roles: roleMap.get(u.id) ?? [u.role as Role],
        title: u.title,
        building_id: u.building_id,
        building_name: u.building_name,
        avatar_color: u.avatar_color,
      }))}
      buildings={buildings}
      currentId={current?.id ?? null}
    />
  );
}
