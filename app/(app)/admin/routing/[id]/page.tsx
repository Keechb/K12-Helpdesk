import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Workflow } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAdminUsers, getBuildings, getRoutingRuleById, getTeamsWithMembers } from "@/lib/queries";
import { isWorkRole } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { RuleForm } from "@/components/admin/rule-form";

type Params = Promise<{ id: string }>;

export default async function EditRoutingRulePage({ params }: { params: Params }) {
  await requireUser();
  const { id } = await params;
  const rule = getRoutingRuleById(id);
  if (!rule) notFound();

  const teams = getTeamsWithMembers().map((t) => ({ id: t.id, name: t.name, product: t.product, color: t.color }));
  const technicians = getAdminUsers()
    .filter((u) => u.roles.some(isWorkRole) && u.active)
    .map((u) => ({ id: u.id, name: u.name, title: u.title || "Staff", products: u.products ?? [] }));
  const buildings = getBuildings();

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/admin/routing">Routing rules</Link>
        <span>/</span>
        <span>{rule.name}</span>
      </div>
      <PageHeader
        kicker={`Automation · order #${rule.sort_order}`}
        icon={<Workflow size={13} />}
        title={rule.name}
        description="Adjust match conditions, destination team, or evaluation order. Changes affect newly created requests."
        actions={<Link href={`/admin/routing?product=${rule.product}`} className="btn btn-secondary"><ArrowLeft size={15} /> Back to routing</Link>}
      />
      <RuleForm
        mode="edit"
        rule={rule}
        teams={teams}
        technicians={technicians}
        buildings={buildings}
      />
    </div>
  );
}
