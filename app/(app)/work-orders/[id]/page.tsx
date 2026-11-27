import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getTicketById } from "@/lib/queries";
import { TicketDetail } from "@/components/workspace/ticket-detail";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function WorkOrderDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const ticket = getTicketById(user, id);
  if (!ticket) notFound();
  if (ticket.product !== "WORK_ORDER") redirect(`/tickets/${ticket.id}`);
  const created = query.created === "1";
  return <TicketDetail user={user} ticket={ticket} created={created} />;
}
