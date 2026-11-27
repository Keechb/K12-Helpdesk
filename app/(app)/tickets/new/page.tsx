import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { canCreateProduct, getBuildingsForUser } from "@/lib/permissions";
import {
  getDevicesForUser,
  getEntrancesForBuildings,
  getRoutingRules,
  getTeamsForProduct,
  getTicketTemplates,
} from "@/lib/queries";
import { TICKET_CATEGORIES, isWorkRole } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { TicketForm } from "@/components/workspace/ticket-form";

export const metadata = { title: "New Technology Ticket · CampusDesk" };

export default async function NewTicketPage() {
  const user = await requireUser();
  if (!canCreateProduct(user, "TICKET")) notFound();

  const buildings = getBuildingsForUser(user);
  const hasWorkAccess = user.roles.some((role) => isWorkRole(role));
  const fixed = !hasWorkAccess && user.roles.some((role) => ["STAFF", "STUDENT", "BUILDING_ADMIN"].includes(role))
    ? buildings[0] ?? null
    : null;
  const devices = user.role === "STUDENT" ? getDevicesForUser(user.id) : [];
  const entrances = getEntrancesForBuildings(buildings.map((building) => building.id));
  const rules = getRoutingRules("TICKET");
  const teams = getTeamsForProduct("TICKET");
  const templates = getTicketTemplates("TICKET");

  return (
    <div className="fade-in">
      <div className="breadcrumbs">
        <Link href="/tickets">Technology Tickets</Link>
        <span>/</span>
        <span>New ticket</span>
      </div>
      <PageHeader
        kicker="Technology workspace"
        icon={<Sparkles size={13} />}
        title="Submit a technology ticket"
        description="Tell us what is broken or what you need. Routing happens automatically, so you don't have to find the right person."
        actions={
          <Link href="/tickets" className="btn btn-secondary">
            <ArrowLeft size={15} /> Back to tickets
          </Link>
        }
      />
      {buildings.length === 0 ? (
        <div className="notice notice-amber">
          No buildings are assigned to your account yet. Ask a system admin to configure your building access.
        </div>
      ) : (
        <TicketForm
          product="TICKET"
          role={user.role}
          fixedBuilding={fixed}
          buildings={buildings}
          categories={TICKET_CATEGORIES.TICKET}
          devices={devices}
          entrances={entrances}
          rules={rules}
          teams={teams}
          templates={templates}
        />
      )}
    </div>
  );
}
