import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getEventById } from "@/lib/queries";
import { EventDetail } from "@/components/events/event-detail";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const event = getEventById(user, id);
  if (!event) notFound();
  return <EventDetail user={user} event={event} created={query.created === "1"} />;
}
