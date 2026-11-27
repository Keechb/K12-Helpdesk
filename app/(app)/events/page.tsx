import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ClipboardCheck,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { canApproveEvents, canCreateProduct, canSeeProduct, getBuildingsForUser } from "@/lib/permissions";
import { getEventStats, getEvents, getEventsBetween, getUpcomingEventsForUser } from "@/lib/queries";
import type { EventWithPeople, SafeUser } from "@/lib/types";
import { EVENT_STATUS_META, EVENT_TYPES, ROLE_META } from "@/lib/types";
import { addMonths, dateKey, fmtEventTime, fmtTime, isSameMonth, isToday, monthLabel, monthParam, monthRange, parseMonth } from "@/lib/format";
import { Avatar, EmptyState, EventStatusBadge, PageHeader, PRODUCT_STYLES, StatCard } from "@/components/ui";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function statusTone(status: string) {
  if (status === "APPROVED") return "green";
  if (status === "REQUESTED") return "amber";
  if (status === "DENIED") return "red";
  if (status === "COMPLETED") return "slate";
  return "gray";
}

export const metadata = { title: "Events · CampusDesk" };

export default async function EventsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  if (!canSeeProduct(user, "EVENT")) notFound();
  const params = await searchParams;
  const month = parseMonth(first(params.month));
  const monthKey = monthParam(month);
  const range = monthRange(month);
  const monthEvents = getEventsBetween(user, range.start, range.end);

  const grid = Array.from({ length: 42 }, (_, index) => {
    const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(firstDay);
    start.setDate(firstDay.getDate() - firstDay.getDay());
    const d = new Date(start);
    d.setDate(start.getDate() + index);
    return d;
  });

  const byDay = new Map<string, EventWithPeople[]>();
  for (const event of monthEvents) {
    const key = dateKey(new Date(event.start_at));
    byDay.set(key, [...(byDay.get(key) ?? []), event]);
  }

  const stats = getEventStats(user);
  const upcoming = getUpcomingEventsForUser(user, 6);
  const allEvents = getEvents(user, {}, 200);
  const now = Date.now();
  const sortedAll = [...allEvents].sort((a, b) => {
    const aFuture = new Date(a.start_at).getTime() >= now;
    const bFuture = new Date(b.start_at).getTime() >= now;
    if (aFuture !== bFuture) return aFuture ? -1 : 1;
    return new Date(a.start_at).getTime() - new Date(b.start_at).getTime();
  });
  const pending = getEvents(user, { status: "REQUESTED", scope: "upcoming" }, 20);
  const canCreate = canCreateProduct(user, "EVENT");
  const canApprove = canApproveEvents(user);
  const buildings = getBuildingsForUser(user);

  return (
    <div className="fade-in">
      <PageHeader
        kicker="Events workspace"
        icon={<CalendarDays size={13} />}
        title="Campus Events"
        description={
          canApprove
            ? "Review event requests, coordinate space and setup, and keep every campus schedule in view."
            : "Request space for your event and follow approval, setup, and scheduling updates."
        }
        actions={
          canCreate ? (
            <Link href="/events/new" className="btn btn-primary">
              <CalendarPlus size={15} />
              Request an event
            </Link>
          ) : null
        }
      />

      <div className="stat-grid">
        <StatCard
          label="Needs review"
          value={stats.requested}
          icon={<ClipboardCheck size={15} />}
          tint="rgba(217,119,6,0.09)"
          color="#b45309"
          meta={<span>{stats.requested ? "Awaiting a decision" : "No pending approvals"}</span>}
        />
        <StatCard
          label="Upcoming events"
          value={stats.upcoming}
          icon={<CalendarCheck2 size={15} />}
          tint="rgba(194,65,12,0.09)"
          color={PRODUCT_STYLES.EVENT.color}
          meta={<span>Across your visible buildings</span>}
        />
        <StatCard
          label="Expected attendance"
          value={stats.totalAttendance.toLocaleString()}
          icon={<Users size={15} />}
          tint="rgba(37,99,235,0.08)"
          color="#2563eb"
          meta={<span>For approved & requested events</span>}
        />
        <StatCard
          label="Completed"
          value={stats.completed}
          icon={<CheckCircle2 size={15} />}
          tint="rgba(21,128,61,0.08)"
          color="#15803d"
          meta={<span>Hosted successfully</span>}
        />
      </div>

      {canApprove && pending.length ? (
        <div className="notice notice-amber" style={{ marginBottom: 16 }}>
          <ClipboardCheck size={16} className="notice-icon" />
          <div style={{ flex: 1 }}>
            <strong>{pending.length} event {pending.length === 1 ? "request needs" : "requests need"} your review.</strong>{" "}
            The soonest is <Link href={`/events/${pending[0].id}`} style={{ textDecoration: "underline", fontWeight: 600 }}>{pending[0].title}</Link>{" "}
            on {fmtEventTime(pending[0].start_at, pending[0].end_at)}.
          </div>
          <Link href="/events?focus=review#approval-queue" className="btn btn-secondary btn-sm" style={{ alignSelf: "center" }}>Review queue</Link>
        </div>
      ) : null}

      {canApprove && pending.length ? (
        <div className="card" id="approval-queue" style={{ marginBottom: 16 }}>
          <div className="card-head">
            <div>
              <div className="card-title">Approval queue</div>
              <div className="card-sub">Requests waiting on a building or district decision</div>
            </div>
            <span className="badge badge-amber">{pending.length} pending</span>
          </div>
          <div className="event-list">
            {pending.map((event) => (
              <div className="event-row" key={event.id} style={{ alignItems: "center" }}>
                <span className="event-date">
                  <span className="event-date-month">{new Date(event.start_at).toLocaleString("en-US", { month: "short" })}</span>
                  <span className="event-date-day">{new Date(event.start_at).getDate()}</span>
                </span>
                <span className="event-main">
                  <span className="event-title" style={{ display: "block" }}>{event.title}</span>
                  <span className="event-meta">
                    {fmtEventTime(event.start_at, event.end_at)} · {event.building_name} · {event.location}
                  </span>
                  <span className="event-meta">
                    Requested by {event.requester_name} · {event.expected_attendance.toLocaleString()} expected
                  </span>
                </span>
                <Link href={`/events/${event.id}`} className="btn btn-secondary btn-sm">Review</Link>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="overview-grid" style={{ marginTop: 0 }}>
        <div className="card calendar-card">
          <div className="calendar-toolbar">
            <div>
              <div className="calendar-title">{monthLabel(month)}</div>
              <div className="card-sub">{monthEvents.length} scheduled {monthEvents.length === 1 ? "event" : "events"} this month</div>
            </div>
            <div className="calendar-nav">
              <Link href={`/events?month=${monthParam(addMonths(month, -1))}`} className="icon-btn" aria-label="Previous month">
                <ChevronLeft size={15} />
              </Link>
              <Link href="/events" className="btn btn-secondary btn-sm">Today</Link>
              <Link href={`/events?month=${monthParam(addMonths(month, 1))}`} className="icon-btn" aria-label="Next month">
                <ChevronRight size={15} />
              </Link>
            </div>
          </div>
          <div className="calendar-scroll">
            <div className="calendar-grid">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div className="cal-weekday" key={day}>{day}</div>
              ))}
              {grid.map((day) => {
                const key = dateKey(day);
                const events = byDay.get(key) ?? [];
                const outside = !isSameMonth(day, month);
                return (
                  <div
                    key={key}
                    className={`cal-day ${outside ? "outside" : ""} ${isToday(day) ? "today" : ""}`}
                  >
                    <span className="cal-date">{day.getDate()}</span>
                    <div className="cal-events">
                      {events.slice(0, 2).map((event) => (
                        <Link
                          key={event.id}
                          href={`/events/${event.id}`}
                          className={`cal-event tone-${statusTone(event.status)}`}
                          title={`${event.title} · ${fmtTime(event.start_at)}`}
                        >
                          <span className="cal-dot" />
                          <span className="truncate">{event.title}</span>
                        </Link>
                      ))}
                      {events.length > 2 ? <span className="cal-more">+{events.length - 2} more</span> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="calendar-legend">
            <span><i className="legend-dot" style={{ background: "#e58a1f" }} /> Needs review</span>
            <span><i className="legend-dot" style={{ background: "#16a34a" }} /> Approved</span>
            <span><i className="legend-dot" style={{ background: "#64748b" }} /> Completed</span>
            <span><i className="legend-dot" style={{ background: "#d92d20" }} /> Declined</span>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Next up</div>
                <div className="card-sub">Approved and pending events</div>
              </div>
              <CalendarDays size={15} style={{ color: "var(--muted)" }} />
            </div>
            {upcoming.length ? (
              <div className="event-list">
                {upcoming.map((event) => (
                  <Link href={`/events/${event.id}`} key={event.id} className="event-row">
                    <span className="event-date">
                      <span className="event-date-month">{new Date(event.start_at).toLocaleString("en-US", { month: "short" })}</span>
                      <span className="event-date-day">{new Date(event.start_at).getDate()}</span>
                    </span>
                    <span className="event-main">
                      <span className="event-title" style={{ display: "block" }}>{event.title}</span>
                      <span className="event-meta">
                        {fmtTime(event.start_at)} · {event.building_code} · {event.location}
                      </span>
                      <span style={{ display: "block", marginTop: 4 }}>
                        <EventStatusBadge status={event.status} />
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="muted small" style={{ padding: 18 }}>No upcoming events in your scope.</div>
            )}
          </div>

          <div className="card" style={{ background: "linear-gradient(160deg, #241308, #33200f)", borderColor: "#55321b" }}>
            <div className="card-pad" style={{ color: "#f6ece2" }}>
              <div className="row" style={{ gap: 8, marginBottom: 7 }}>
                <Sparkles size={15} style={{ color: "#ffc69a" }} />
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#d5ab8d" }}>
                  Building access
                </span>
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 21, letterSpacing: "-0.02em" }}>
                {buildings.length} {buildings.length === 1 ? "campus" : "campuses"} in view
              </div>
              <div style={{ fontSize: 11, color: "#c3a28a", marginTop: 5, lineHeight: 1.5 }}>
                {buildings.slice(0, 4).map((b) => b.name).join(" · ")}
                {buildings.length > 4 ? ` · +${buildings.length - 4} more` : ""}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">Event schedule</div>
            <div className="card-sub">Upcoming first, then recent history · {sortedAll.length} total</div>
          </div>
          <span className="badge badge-orange">{EVENT_TYPES.length} event types</span>
        </div>
        {sortedAll.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Date & time</th>
                  <th>Building</th>
                  <th>Requested by</th>
                  <th>Attendance</th>
                  <th>Setup team</th>
                  <th>Status</th>
                  <th aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {sortedAll.map((event) => (
                  <tr key={event.id}>
                    <td>
                      <div className="ticket-title-cell" style={{ minWidth: 210 }}>
                        <Link href={`/events/${event.id}`} className="ticket-title">{event.title}</Link>
                        <span className="ticket-meta">
                          <span className="mono" style={{ fontSize: 10 }}>{event.number}</span>
                          <span>·</span>
                          <span>{event.event_type}</span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="small" style={{ color: "var(--ink-soft)" }}>{fmtEventTime(event.start_at, event.end_at)}</div>
                    </td>
                    <td><span className="team-chip">{event.building_code}</span></td>
                    <td>
                      <div className="requester-cell">
                        <Avatar name={event.requester_name} color={event.requester_color} size="sm" />
                        <div>
                          <div className="requester-name">{event.requester_name}</div>
                          <div className="requester-sub">{ROLE_META[event.requester_role].short}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className="small">{event.expected_attendance.toLocaleString()}</span></td>
                    <td>
                      {event.team_name ? (
                        <span className="team-chip">
                          <span className="team-dot" style={{ background: event.team_color ?? "#94a3b8" }} />
                          {event.team_name}
                        </span>
                      ) : (
                        <span className="assignee-empty">Not assigned</span>
                      )}
                    </td>
                    <td><EventStatusBadge status={event.status} /></td>
                    <td>
                      <Link href={`/events/${event.id}`} className="table-action" aria-label="Open event">
                        <ArrowRight size={15} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<CalendarDays size={22} />}
            title="No events scheduled"
            text="When an event request is submitted, it will appear on the calendar and in this schedule."
            action={canCreate ? <Link href="/events/new" className="btn btn-primary btn-sm"><CalendarPlus size={14} /> Request an event</Link> : null}
          />
        )}
      </div>
    </div>
  );
}
