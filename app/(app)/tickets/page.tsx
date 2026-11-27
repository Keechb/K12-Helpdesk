import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canSeeProduct } from "@/lib/permissions";
import { TicketWorkspace } from "@/components/workspace/ticket-workspace";

export const metadata = { title: "Technology Tickets · CampusDesk" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function TicketsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  if (!canSeeProduct(user, "TICKET")) notFound();
  const params = await searchParams;
  return <TicketWorkspace user={user} product="TICKET" params={params} />;
}
