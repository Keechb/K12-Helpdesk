import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Inbox,
  Plus,
  Ticket,
  Wrench,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getMyEvents, getMyTickets } from "@/lib/queries";
import { isOpenStatus, PRODUCT_META, type EventWithPeople, type TicketWithPeople } from "@/lib/types";
import { fmtEventTime, fmtDate, isOverdue, relativeTime } from "@/lib/format";
import {
  EmptyState,
  EventStatusBadge,
  PageHeader,
  PriorityLabel,
  PRODUCT_STYLES,
  StatCard,
  StatusBadge,
} from "@/components/ui";

export const metadata = { title: "My Requests · CampusDesk" };

export default async function MyRequestsPage() {
  const user = await requireUser();
  const tickets = getMyTickets(user);
  const events = getMyEvents(user.id);

  const active = tickets.filter((t) => isOpenStatus(t.status));
  const resolved = tickets.filter((t) => t.status === "RESOLVED" || t.status === "CLOSED");
  const upcomingEvents = events.filter(
    (e) => new Date(e.start_at).getTime() >= Date.now() && ["REQUESTED", "APPROVED"].includes(e.status)
  );

  return (
    <div className="fade-in">
      <PageHeader
        kicker="Your history"
        icon={<ClipboardList size={13} />}
        title="My requests"
        description="Every ticket, work order, and event request you have submitted — with the latest status and team assignment."
        actions={
          <Link href="/new" className="btn btn-primary">
            <Plus size={15} /> New request
          </Link>
        }
      />

      <div className="stat-grid">
        <StatCard
          label="Active requests"
          value={active.length}
          icon={<Inbox size={15} />}
          tint="rgba(37,99,235,0.08)"
          color="#2563eb"
          meta={<span>{active.filter((t) => t.status === "OPEN").length} awaiting pickup</span>}
        />
        <StatCard
          label="Resolved or closed"
          value={resolved.length}
          icon={<CheckCircle2 size={15} />}
          tint="rgba(21,128,61,0.08)"
          color="#15803d"
          meta={<span>{tickets.length} requests all time</span>}
        />
        <StatCard
          label="Upcoming events"
          value={upcomingEvents.length}
          icon={<CalendarDays size={15} />}
          tint="rgba(194,65,12,0.09)"
          color={PRODUCT_STYLES.EVENT.color}
          meta={<span>{events.filter((e) => e.status === "REQUESTED").length} awaiting review</span>}
        />
        <StatCard
          label="Event requests"
          value={events.length}
          icon={<ClipboardList size={15} />}
          tint="rgba(217,119,6,0.09)"
          color="#b45309"
          meta={<span>{events.filter((e) => e.status === "APPROVED").length} approved</span>}
        />
      </div>

      <div className="stack">
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Technology & maintenance</div>
              <div className="card-sub">Tickets and work orders you submitted</div>
            </div>
            <span className="badge badge-outline">{tickets.length} total</span>
          </div>
          {tickets.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Type</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Assigned team</th>
                    <th>Submitted</th>
                    <th aria-label="Open" />
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket) => (
                    <MyTicketRow key={ticket.id} ticket={ticket} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={<Ticket size={22} />}
              title="No requests yet"
              text="Submit a technology ticket or maintenance work order and its progress will appear here."
              action={<Link href="/new" className="btn btn-primary btn-sm"><Plus size={14} /> Start a request</Link>}
            />
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Event requests</div>
              <div className="card-sub">Space requests and their review status</div>
            </div>
            <span className="badge badge-outline">{events.length} total</span>
          </div>
          {events.length ? (
            <div className="event-list">
              {events.map((event) => (
                <MyEventRow key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<CalendarDays size={22} />}
              title="No event requests"
              text="Need a space for a family night, meeting, or performance? Submit an event request to get started."
              action={<Link href="/events/new" className="btn btn-primary btn-sm"><Plus size={14} /> Request an event</Link>}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function MyTicketRow({ ticket }: { ticket: TicketWithPeople }) {
  const meta = PRODUCT_META[ticket.product];
  return (
    <tr>
      <td>
        <div className="ticket-title-cell" style={{ minWidth: 250 }}>
          <Link href={`${meta.href}/${ticket.id}`} className="ticket-title">{ticket.title}</Link>
          <span className="ticket-meta">
            <span className="mono" style={{ fontSize: 10 }}>{ticket.number}</span>
            <span>·</span>
            <span>{ticket.building_name}</span>
            <span>·</span>
            <span>{ticket.location}</span>
          </span>
        </div>
      </td>
      <td>
        <span className={`badge badge-${ticket.product === "TICKET" ? "blue" : "amber"}`}>
          {ticket.product === "TICKET" ? <Ticket size={10} /> : <Wrench size={10} />}
          {meta.singular}
        </span>
      </td>
      <td><PriorityLabel priority={ticket.priority} /></td>
      <td>
        <div style={{ display: "flex", flexDirection: "column", gap: 3, alignItems: "flex-start" }}>
          <StatusBadge status={ticket.status} />
          {isOverdue(ticket.due_at, ticket.status) ? <span className="badge badge-red" style={{ height: 17, fontSize: 9 }}>Past SLA</span> : null}
        </div>
      </td>
      <td>
        {ticket.team_name ? (
          <span className="team-chip">
            <span className="team-dot" style={{ background: ticket.team_color ?? "#94a3b8" }} />
            {ticket.team_name}
          </span>
        ) : (
          <span className="assignee-empty">Pending triage</span>
        )}
      </td>
      <td>
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <span className="small">{relativeTime(ticket.created_at)}</span>
          <span className="tiny muted">{fmtDate(ticket.created_at)}</span>
        </div>
      </td>
      <td>
        <Link href={`${meta.href}/${ticket.id}`} className="table-action" aria-label="Open request">
          <ArrowRight size={15} />
        </Link>
      </td>
    </tr>
  );
}

function MyEventRow({ event }: { event: EventWithPeople }) {
  const start = new Date(event.start_at);
  return (
    <Link href={`/events/${event.id}`} className="event-row">
      <span className="event-date">
        <span className="event-date-month">{start.toLocaleString("en-US", { month: "short" })}</span>
        <span className="event-date-day">{start.getDate()}</span>
      </span>
      <span className="event-main">
        <span className="event-title" style={{ display: "block" }}>{event.title}</span>
        <span className="event-meta">
          <Clock3 size={11} /> {fmtEventTime(event.start_at, event.end_at)} · {event.building_name} · {event.location}
        </span>
        <span className="event-meta">
          <span className="mono" style={{ fontSize: 9.5 }}>{event.number}</span> · {event.expected_attendance.toLocaleString()} expected
        </span>
      </span>
      <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
        <EventStatusBadge status={event.status} />
        <span className="tiny muted">{event.team_name ?? "No setup team"}</span>
      </span>
    </Link>
  );
}
