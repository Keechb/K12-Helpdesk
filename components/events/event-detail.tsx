import Link from "next/link";
import {
  ArrowLeft,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Hash,
  MapPin,
  MessageSquare,
  Users,
  XCircle,
} from "lucide-react";
import type { EventWithPeople, SafeUser } from "@/lib/types";
import { EVENT_STATUS_META, ROLE_META } from "@/lib/types";
import { canApproveEvent, canSeeProduct } from "@/lib/permissions";
import { getActivity, getComments, getTeamsForProduct } from "@/lib/queries";
import { fmtDate, fmtDateTime, fmtEventTime, fmtTime, relativeTime } from "@/lib/format";
import { Avatar, EventStatusBadge } from "@/components/ui";
import { addEventCommentAction, assignEventTeamAction, decideEventAction } from "@/lib/actions/events";
import { SubmitButton } from "@/components/submit-button";

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  created: <CalendarDays size={12} />,
  routed: <CheckCircle2 size={12} />,
  decision: <ClipboardCheck size={12} />,
  status: <CalendarCheck2 size={12} />,
  comment: <MessageSquare size={12} />,
  note: <MessageSquare size={12} />,
  assigned: <Users size={12} />,
};

export function EventDetail({
  user,
  event,
  created,
}: {
  user: SafeUser;
  event: EventWithPeople;
  created: boolean;
}) {
  const canDecide = canApproveEvent(user, event);
  const comments = getComments("EVENT", event.id, false);
  const activity = getActivity("EVENT", event.id);
  const teams = getTeamsForProduct("EVENT");
  const start = new Date(event.start_at);
  const approved = event.status === "APPROVED";
  const declined = event.status === "DENIED";
  const requested = event.status === "REQUESTED";
  const completed = event.status === "COMPLETED";

  return (
    <div className="fade-in">
      <div className="breadcrumbs">
        <Link href="/events">Events</Link>
        <span>/</span>
        <span className="mono">{event.number}</span>
      </div>

      {created ? (
        <div className="notice notice-orange" style={{ marginBottom: 14 }}>
          <CheckCircle2 size={16} className="notice-icon" />
          <span>
            <strong>Your event request was submitted.</strong> {event.team_name} has been added for setup
            planning. You&apos;ll get an update after the space review.
          </span>
        </div>
      ) : null}

      <div className="event-detail-hero">
        <div className="event-detail-date">
          <div className="event-detail-dateblock">
            <span className="event-detail-month">{start.toLocaleString("en-US", { month: "short" })}</span>
            <span className="event-detail-day">{start.getDate()}</span>
            <span style={{ fontSize: 8.5, color: "var(--muted)" }}>
              {start.toLocaleString("en-US", { weekday: "short" })}
            </span>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="detail-number" style={{ marginBottom: 5 }}>
              <span className="mono">{event.number}</span>
              <span>·</span>
              <span>{event.event_type}</span>
            </div>
            <h1 className="detail-title">{event.title}</h1>
            <div className="detail-meta">
              <EventStatusBadge status={event.status} />
              <span className="badge badge-outline"><MapPin size={11} /> {event.location}</span>
              <span className="badge badge-outline"><Users size={11} /> {event.expected_attendance.toLocaleString()} expected</span>
            </div>
          </div>
        </div>
        <div className="detail-actions-row">
          <Link href="/events" className="btn btn-secondary">
            <ArrowLeft size={15} /> Calendar
          </Link>
        </div>
      </div>

      <div className="detail-grid">
        <div className="detail-main">
          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Event overview</div>
                <div className="card-sub">Submitted {relativeTime(event.created_at)}</div>
              </div>
              <CalendarClock size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="card-pad">
              <p className="prose">{event.description}</p>
              <div className="event-schedule-strip">
                <span className="event-schedule-icon"><Clock3 size={16} /></span>
                <div>
                  <div className="event-schedule-title">{fmtEventTime(event.start_at, event.end_at)}</div>
                  <div className="event-schedule-sub">{event.building_name} · {event.location}</div>
                </div>
              </div>
              {event.decision_note ? (
                <div className={`notice ${declined ? "notice-red" : "notice-green"}`} style={{ marginTop: 15 }}>
                  {declined ? <XCircle size={15} className="notice-icon" /> : <CheckCircle2 size={15} className="notice-icon" />}
                  <span><strong>Decision note:</strong> {event.decision_note}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Setup requirements</div>
                <div className="card-sub">What the crew needs to prepare</div>
              </div>
              <ClipboardCheck size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="card-pad">
              {event.setup_notes ? (
                <p className="prose">{event.setup_notes}</p>
              ) : (
                <p className="muted small">No setup notes were provided. The setup crew will confirm details before the event.</p>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Conversation</div>
                <div className="card-sub">
                  {comments.length ? `${comments.length} ${comments.length === 1 ? "update" : "updates"}` : "No replies yet"}
                </div>
              </div>
              <MessageSquare size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="card-pad" style={{ paddingTop: 6 }}>
              {comments.length ? (
                comments.map((comment) => (
                  <div className="comment" key={comment.id}>
                    <Avatar name={comment.author_name} color={comment.author_color} size="sm" />
                    <div className="comment-body">
                      <div className="comment-head">
                        <span className="comment-author">{comment.author_name}</span>
                        <span className={`badge badge-${ROLE_META[comment.author_role].tone}`} style={{ height: 17, fontSize: 8.5 }}>
                          {ROLE_META[comment.author_role].short}
                        </span>
                        <span className="comment-time">{relativeTime(comment.created_at)}</span>
                      </div>
                      <div className="comment-text">{comment.body}</div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="muted small" style={{ padding: "8px 0 4px" }}>Ask a question or share a planning update.</p>
              )}
              <form action={addEventCommentAction} className="comment-form" style={{ marginTop: 8 }}>
                <input type="hidden" name="eventId" value={event.id} />
                <Avatar name={user.name} color={user.avatar_color} size="sm" />
                <div className="comment-input-wrap">
                  <textarea name="body" placeholder="Add an update or ask a question…" required />
                  <div className="comment-form-foot">
                    <span className="tiny muted">Visible to the requester and planning team.</span>
                    <SubmitButton className="btn btn-primary btn-sm" pendingText="Posting…">
                      <MessageSquare size={13} /> Post update
                    </SubmitButton>
                  </div>
                </div>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">History</div>
                <div className="card-sub">Approval and scheduling activity</div>
              </div>
              <CalendarDays size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="card-pad">
              <div className="timeline">
                {activity.map((item, index) => (
                  <div className="timeline-item" key={item.id}>
                    <div className="timeline-rail">
                      <span className={`timeline-dot kind-${item.kind}`}>{ACTIVITY_ICONS[item.kind] ?? <CalendarDays size={12} />}</span>
                      {index < activity.length - 1 ? <span className="timeline-line" /> : null}
                    </div>
                    <div className="timeline-content">
                      <div className="timeline-text">
                        <strong>{item.actor_name ?? "CampusDesk automation"}</strong> {item.message}
                      </div>
                      <div className="timeline-time">{relativeTime(item.created_at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <aside className="detail-side">
          {canDecide ? (
            <div className="aside-card accent">
              <div className="section-head">
                <div className="section-title">Decision</div>
                <ClipboardCheck size={15} style={{ color: "var(--brand)" }} />
              </div>
              {requested ? (
                <form action={decideEventAction} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <input type="hidden" name="eventId" value={event.id} />
                  <textarea
                    name="decisionNote"
                    className="textarea"
                    style={{ minHeight: 62, fontSize: 12 }}
                    placeholder="Optional note to the requester…"
                  />
                  <div className="decision-actions">
                    <button type="submit" name="status" value="APPROVED" className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                      <CheckCircle2 size={13} /> Approve
                    </button>
                    <button type="submit" name="status" value="DENIED" className="btn btn-danger btn-sm" style={{ flex: 1 }}>
                      <XCircle size={13} /> Decline
                    </button>
                  </div>
                </form>
              ) : (
                <div>
                  <div className="notice notice-green" style={{ fontSize: 10.8 }}>
                    <CheckCircle2 size={13} className="notice-icon" />
                    <span>
                      This event is {EVENT_STATUS_META[event.status].label.toLowerCase()}.
                      {event.decided_at ? ` Decision recorded ${relativeTime(event.decided_at)}.` : ""}
                    </span>
                  </div>
                  {approved ? (
                    <form action={decideEventAction} style={{ marginTop: 8 }}>
                      <input type="hidden" name="eventId" value={event.id} />
                      <input type="hidden" name="status" value="COMPLETED" />
                      <SubmitButton className="btn btn-secondary btn-sm btn-block" pendingText="Updating…">
                        Mark event completed
                      </SubmitButton>
                    </form>
                  ) : null}
                </div>
              )}
              {event.decision_note ? (
                <div className="tiny muted" style={{ marginTop: 9, lineHeight: 1.5 }}>
                  <strong>Note:</strong> {event.decision_note}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="aside-card accent">
              <div className="section-head">
                <div className="section-title">Request status</div>
                <CalendarCheck2 size={15} style={{ color: "var(--brand)" }} />
              </div>
              <div style={{ fontSize: 13, fontWeight: 650 }}>{EVENT_STATUS_META[event.status].label}</div>
              <p className="muted small" style={{ marginTop: 4, lineHeight: 1.5 }}>
                {requested
                  ? "Your building reviewer is checking space and setup availability."
                  : approved
                    ? "The space is confirmed. The setup crew will coordinate details before the event."
                    : completed
                      ? "This event has been completed."
                      : "This request was declined. Review the decision note for details."}
              </p>
            </div>
          )}

          <div className="aside-card">
            <div className="section-head">
              <div className="section-title">Setup team</div>
              <Users size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="assignment-current">
              {event.team_name ? (
                <>
                  <span className="avatar avatar-sm" style={{ background: event.team_color ?? "var(--brand)" }}>
                    {event.team_name.charAt(0)}
                  </span>
                  <div>
                    <div className="person-name">{event.team_name}</div>
                    <div className="person-sub">Event setup & turnover</div>
                  </div>
                </>
              ) : (
                <span className="muted small">No setup team assigned.</span>
              )}
            </div>
            {canDecide ? (
              <form action={assignEventTeamAction} className="assignment-form" style={{ marginTop: 9 }}>
                <input type="hidden" name="eventId" value={event.id} />
                <select name="teamId" className="select" defaultValue={event.assigned_team_id ?? ""}>
                  <option value="">No setup team</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>{team.name}</option>
                  ))}
                </select>
                <SubmitButton className="btn btn-secondary btn-sm" pendingText="Saving…">Update team</SubmitButton>
              </form>
            ) : null}
          </div>

          <div className="aside-card">
            <div className="section-head">
              <div className="section-title">Requested by</div>
              <CalendarDays size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="person-card" style={{ paddingTop: 0 }}>
              <Avatar name={event.requester_name} color={event.requester_color} />
              <div>
                <div className="person-name">{event.requester_name}</div>
                <div className="person-sub">{ROLE_META[event.requester_role].label}</div>
              </div>
            </div>
            <div className="detail-list">
              <div className="detail-row">
                <span className="detail-label">Building</span>
                <span className="detail-value">{event.building_name}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Space</span>
                <span className="detail-value">{event.location}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Attendance</span>
                <span className="detail-value">{event.expected_attendance.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="aside-card">
            <div className="section-head">
              <div className="section-title">Schedule</div>
              <Clock3 size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="detail-list">
              <div className="detail-row">
                <span className="detail-label">Date</span>
                <span className="detail-value">{fmtDate(event.start_at)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Time</span>
                <span className="detail-value">{fmtTime(event.start_at)} – {fmtTime(event.end_at)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Type</span>
                <span className="detail-value">{event.event_type}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Reference</span>
                <span className="detail-value mono">{event.number}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Submitted</span>
                <span className="detail-value">{fmtDateTime(event.created_at)}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
