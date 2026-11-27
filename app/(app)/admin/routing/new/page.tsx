import Link from "next/link";
import { ArrowLeft, Workflow } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAdminUsers, getBuildings, getTeamsWithMembers } from "@/lib/queries";
import { isWorkRole } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { RuleForm } from "@/components/admin/rule-form";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata = { title: "New Routing Rule · CampusDesk" };

export default async function NewRoutingRulePage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const params = await searchParams;
  const raw = params.product;
  const requested = Array.isArray(raw) ? raw[0] : raw;
  const initialProduct = requested === "WORK_ORDER" ? "WORK_ORDER" : "TICKET";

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
        <span>New rule</span>
      </div>
      <PageHeader
        kicker="Automation"
        icon={<Workflow size={13} />}
        title="Create a routing rule"
        description="Define the match conditions and destination queue. Put specific rules before general fallbacks."
        actions={<Link href="/admin/routing" className="btn btn-secondary"><ArrowLeft size={15} /> Back to routing</Link>}
      />
      <RuleForm
        mode="create"
        teams={teams}
        technicians={technicians}
        buildings={buildings}
        initialProduct={initialProduct}
      />
    </div>
  );
}
