import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canSeeProduct } from "@/lib/permissions";
import { TicketWorkspace } from "@/components/workspace/ticket-workspace";

export const metadata = { title: "Work Orders · CampusDesk" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function WorkOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  if (!canSeeProduct(user, "WORK_ORDER")) notFound();
  const params = await searchParams;
  return <TicketWorkspace user={user} product="WORK_ORDER" params={params} />;
}
