import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getEmailDomain } from "@/lib/env";
import { getBuildings } from "@/lib/queries";
import { PageHeader } from "@/components/ui";
import { NewUserForm } from "@/components/admin/new-user-form";

export const metadata = { title: "Add User · CampusDesk" };

export default async function NewUserPage() {
  await requireUser();
  const buildings = getBuildings();

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/admin">Admin</Link>
        <span>/</span>
        <Link href="/admin/users">Users</Link>
        <span>/</span>
        <span>New user</span>
      </div>
      <PageHeader
        kicker="Access control"
        icon={<UserPlus size={13} />}
        title="Add a user"
        description="Create a district account. You can fine-tune building and product access after the account exists."
        actions={<Link href="/admin/users" className="btn btn-secondary"><ArrowLeft size={15} /> Back to users</Link>}
      />
      <NewUserForm buildings={buildings} emailPlaceholder={`name@${getEmailDomain()}`} />
    </div>
  );
}
