import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Wrench } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { canCreateProduct, getBuildingsForUser } from "@/lib/permissions";
import {
  getEntrancesForBuildings,
  getRoutingRules,
  getTeamsForProduct,
  getTicketTemplates,
} from "@/lib/queries";
import { TICKET_CATEGORIES, isWorkRole } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { TicketForm } from "@/components/workspace/ticket-form";

export const metadata = { title: "New Work Order · CampusDesk" };

export default async function NewWorkOrderPage() {
  const user = await requireUser();
  if (!canCreateProduct(user, "WORK_ORDER")) notFound();

  const buildings = getBuildingsForUser(user);
  const hasWorkAccess = user.roles.some((role) => isWorkRole(role));
  const fixed = !hasWorkAccess && user.roles.some((role) => ["STAFF", "STUDENT", "BUILDING_ADMIN"].includes(role))
    ? buildings[0] ?? null
    : null;
  const entrances = getEntrancesForBuildings(buildings.map((building) => building.id));
  const rules = getRoutingRules("WORK_ORDER");
  const teams = getTeamsForProduct("WORK_ORDER");
  const templates = getTicketTemplates("WORK_ORDER");

  return (
    <div className="fade-in">
      <div className="breadcrumbs">
        <Link href="/work-orders">Maintenance Work Orders</Link>
        <span>/</span>
        <span>New work order</span>
      </div>
      <PageHeader
        kicker="Facilities workspace"
        icon={<Wrench size={13} />}
        title="Submit a maintenance work order"
        description="Report a repair, safety issue, or building system problem. The facilities team is matched automatically by category and urgency."
        actions={
          <Link href="/work-orders" className="btn btn-secondary">
            <ArrowLeft size={15} /> Back to work orders
          </Link>
        }
      />
      {buildings.length === 0 ? (
        <div className="notice notice-amber">
          No buildings are assigned to your account yet. Ask a system admin to configure your building access.
        </div>
      ) : (
        <TicketForm
          product="WORK_ORDER"
          role={user.role}
          fixedBuilding={fixed}
          buildings={buildings}
          categories={TICKET_CATEGORIES.WORK_ORDER}
          devices={[]}
          entrances={entrances}
          rules={rules}
          teams={teams}
          templates={templates}
        />
      )}
    </div>
  );
}
