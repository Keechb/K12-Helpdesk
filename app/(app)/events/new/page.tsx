import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarPlus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { canCreateProduct, getBuildingsForUser } from "@/lib/permissions";
import { getDb } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { EventForm } from "@/components/events/event-form";
import { defaultEventTeam } from "@/lib/routing";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function localValue(daysAhead: number, hour: number, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const metadata = { title: "Request an Event · CampusDesk" };

export default async function NewEventPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  if (!canCreateProduct(user, "EVENT")) notFound();
  await searchParams;

  const buildings = getBuildingsForUser(user);
  const fixed = ["STAFF", "BUILDING_ADMIN"].includes(user.role) ? buildings[0] ?? null : null;
  const team = defaultEventTeam();
  const db = getDb();
  const hasTeam = team
    ? (db.prepare("SELECT COUNT(*) AS c FROM teams WHERE id = ?").get(team.id) as { c: number }).c > 0
    : false;

  return (
    <div className="fade-in">
      <div className="breadcrumbs">
        <Link href="/events">Events</Link>
        <span>/</span>
        <span>New request</span>
      </div>
      <PageHeader
        kicker="Events workspace"
        icon={<CalendarPlus size={13} />}
        title="Request an event"
        description="Tell us about the space, time, and setup you need. Your building reviewer will confirm availability before the event is final."
        actions={
          <Link href="/events" className="btn btn-secondary">
            <ArrowLeft size={15} /> Back to calendar
          </Link>
        }
      />
      {buildings.length === 0 ? (
        <div className="notice notice-amber">
          No buildings are assigned to your account yet. Ask a system admin to configure your access.
        </div>
      ) : (
        <EventForm
          fixedBuilding={fixed}
          buildings={buildings}
          defaultStart={localValue(7, 17, 0)}
          defaultEnd={localValue(7, 19, 0)}
          setupTeam={hasTeam && team ? { name: team.name, color: team.color } : null}
        />
      )}
    </div>
  );
}
