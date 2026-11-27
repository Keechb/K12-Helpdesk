import Link from "next/link";
import { ArrowRight, CalendarDays, Search, Ticket, Wrench } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { searchAll } from "@/lib/queries";
import { PRODUCT_META } from "@/lib/types";
import { fmtEventTime, relativeTime } from "@/lib/format";
import { EmptyState, EventStatusBadge, PageHeader, PriorityLabel, StatusBadge } from "@/components/ui";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata = { title: "Search · CampusDesk" };

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const raw = params.q;
  const q = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const results = searchAll(user, q);
  const total = results.tickets.length + results.events.length;

  return (
    <div className="fade-in">
      <PageHeader
        kicker="Search"
        icon={<Search size={13} />}
        title={q ? `Results for “${q}”` : "Search CampusDesk"}
        description={
          q
            ? `${total} ${total === 1 ? "match" : "matches"} in the requests and events you can access.`
            : "Search across ticket numbers, work orders, locations, event titles, and request details."
        }
      />

      <form action="/search" method="get" className="search-page-form">
        <Search size={17} />
        <input name="q" defaultValue={q} placeholder="Try a ticket number, room, or keyword…" autoFocus />
        <button type="submit" className="btn btn-primary">Search</button>
      </form>

      {!q ? (
        <div className="card" style={{ padding: 8 }}>
          <EmptyState
            icon={<Search size={22} />}
            title="Find anything you have access to"
            text="Results respect your role and building scope. IT and maintenance staff see their assigned locations; staff and students see their own requests."
          />
        </div>
      ) : total === 0 ? (
        <div className="card" style={{ padding: 8 }}>
          <EmptyState
            icon={<Search size={22} />}
            title="No matches found"
            text="Try a broader phrase, a request number like TKT-1004, or a room name."
          />
        </div>
      ) : (
        <div className="stack">
          {results.tickets.length ? (
            <div className="card">
              <div className="card-head">
                <div>
                  <div className="card-title">Tickets & work orders</div>
                  <div className="card-sub">{results.tickets.length} matching requests</div>
                </div>
                <span className="badge badge-outline">{results.tickets.length}</span>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Request</th>
                      <th>Type</th>
                      <th>Building</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Updated</th>
                      <th aria-label="Open" />
                    </tr>
                  </thead>
                  <tbody>
                    {results.tickets.map((ticket) => {
                      const meta = PRODUCT_META[ticket.product];
                      return (
                        <tr key={ticket.id}>
                          <td>
                            <div className="ticket-title-cell">
                              <Link href={`${meta.href}/${ticket.id}`} className="ticket-title">{ticket.title}</Link>
                              <span className="ticket-meta">
                                <span className="mono" style={{ fontSize: 10 }}>{ticket.number}</span>
                                <span>·</span>
                                <span>{ticket.category}</span>
                              </span>
                            </div>
                          </td>
                          <td>
                            <span className={`badge badge-${ticket.product === "TICKET" ? "blue" : "amber"}`}>
                              {ticket.product === "TICKET" ? <Ticket size={10} /> : <Wrench size={10} />}
                              {meta.singular}
                            </span>
                          </td>
                          <td><span className="small">{ticket.building_name}</span></td>
                          <td><PriorityLabel priority={ticket.priority} /></td>
                          <td><StatusBadge status={ticket.status} /></td>
                          <td><span className="small">{relativeTime(ticket.updated_at)}</span></td>
                          <td>
                            <Link href={`${meta.href}/${ticket.id}`} className="table-action"><ArrowRight size={15} /></Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {results.events.length ? (
            <div className="card">
              <div className="card-head">
                <div>
                  <div className="card-title">Events</div>
                  <div className="card-sub">{results.events.length} matching events</div>
                </div>
                <span className="badge badge-outline">{results.events.length}</span>
              </div>
              <div className="event-list">
                {results.events.map((event) => (
                  <Link href={`/events/${event.id}`} key={event.id} className="event-row">
                    <span className="event-date">
                      <span className="event-date-month">{new Date(event.start_at).toLocaleString("en-US", { month: "short" })}</span>
                      <span className="event-date-day">{new Date(event.start_at).getDate()}</span>
                    </span>
                    <span className="event-main">
                      <span className="event-title" style={{ display: "block" }}>{event.title}</span>
                      <span className="event-meta">
                        <CalendarDays size={11} /> {fmtEventTime(event.start_at, event.end_at)} · {event.building_name} · {event.location}
                      </span>
                    </span>
                    <EventStatusBadge status={event.status} />
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
