import Link from "next/link";
import {
  Activity as ActivityIcon,
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Clock3,
  Cpu,
  DoorOpen,
  Flag,
  Hash,
  Lock,
  MapPin,
  MessageSquare,
  Route,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Ticket as TicketIcon,
  UserPlus,
  Wrench,
  XCircle,
} from "lucide-react";
import type { SafeUser, TicketWithPeople } from "@/lib/types";
import { PRIORITY_META, PRODUCT_META, ROLE_META, isWorkRole } from "@/lib/types";
import { canViewInternalNotes, canWorkTicket } from "@/lib/permissions";
import {
  getActivity,
  getAssignableTechnicians,
  getComments,
  getRoutingRuleById,
  getTeamsForProduct,
} from "@/lib/queries";
import { fmtDate, fmtDateTime, isOverdue, relativeTime, titleCase } from "@/lib/format";
import { Avatar, PriorityLabel, StatusBadge } from "@/components/ui";
import {
  addTicketCommentAction,
  assignTicketAction,
  claimTicketAction,
  updateTicketPriorityAction,
  updateTicketStatusAction,
} from "@/lib/actions/tickets";
import { SubmitButton } from "@/components/submit-button";

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  created: <TicketIcon size={12} />,
  routed: <Route size={12} />,
  assigned: <UserPlus size={12} />,
  status: <ActivityIcon size={12} />,
  note: <StickyNote size={12} />,
  comment: <MessageSquare size={12} />,
  priority: <Flag size={12} />,
  decision: <CheckCircle2 size={12} />,
  privacy: <Lock size={12} />,
};

export function TicketDetail({
  user,
  ticket,
  created,
}: {
  user: SafeUser;
  ticket: TicketWithPeople;
  created: boolean;
}) {
  const meta = PRODUCT_META[ticket.product];
  const canWork = canWorkTicket(user, ticket);
  const showInternal = canViewInternalNotes(user);
  const comments = getComments(ticket.product, ticket.id, showInternal);
  const activity = getActivity(ticket.product, ticket.id);
  const teams = getTeamsForProduct(ticket.product);
  const technicians = canWork ? getAssignableTechnicians(ticket) : [];
  const rule = ticket.routing_rule_id ? getRoutingRuleById(ticket.routing_rule_id) : null;
  const isPersonal = user.role === "STAFF" || user.role === "STUDENT";
  const over = isOverdue(ticket.due_at, ticket.status);
  const base = meta.href;

  return (
    <div className="fade-in">
      <div className="breadcrumbs">
        <Link href={base}>{meta.label}</Link>
        <span>/</span>
        <span className="mono">{ticket.number}</span>
      </div>

      {created ? (
        <div className="notice notice-green" style={{ marginBottom: 14 }}>
          <CheckCircle2 size={16} className="notice-icon" />
          <span>
            <strong>Your {ticket.product === "TICKET" ? "ticket" : "work order"} was submitted.</strong>{" "}
            {ticket.team_name
              ? `It was automatically routed to ${ticket.team_name} and is now in their queue.`
              : "It is waiting for manual triage."}
          </span>
        </div>
      ) : null}

      <div className="detail-head">
        <div className="detail-title-wrap">
          <div className="detail-number">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              {ticket.product === "TICKET" ? <TicketIcon size={12} /> : <Wrench size={12} />}
              {ticket.number}
            </span>
            <span>·</span>
            <span>{meta.singular}</span>
          </div>
          <h1 className="detail-title">{ticket.title}</h1>
          <div className="detail-meta">
            <StatusBadge status={ticket.status} />
            <PriorityLabel priority={ticket.priority} />
            <span className="badge badge-outline">{ticket.category}</span>
            <span className="badge badge-outline">
              <Building2 size={11} />
              {ticket.building_name}
            </span>
            {ticket.location ? (
              <span className="tiny muted" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <MapPin size={11} /> {ticket.location}
              </span>
            ) : null}
            {ticket.entrance_name ? (
              <span className="badge badge-outline"><DoorOpen size={11} /> {ticket.entrance_name}</span>
            ) : null}
            {over ? <span className="badge badge-red">Past response target</span> : null}
          </div>
        </div>
        <div className="page-actions">
          <Link href={base} className="btn btn-secondary">
            <ArrowLeft size={15} /> Back to {ticket.product === "TICKET" ? "tickets" : "work orders"}
          </Link>
        </div>
      </div>

      <div className="detail-grid">
        <div className="detail-main">
          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Request details</div>
                <div className="card-sub">Submitted {relativeTime(ticket.created_at)} · updated {relativeTime(ticket.updated_at)}</div>
              </div>
              <span className="badge badge-outline">
                <Clock3 size={11} />
                {ticket.status === "CLOSED" ? "Closed" : `Due ${fmtDate(ticket.due_at)}`}
              </span>
            </div>
            <div className="card-pad">
              <p className="prose">{ticket.description}</p>

              {ticket.device_name ? (
                <div className="device-summary" style={{ marginTop: 18 }}>
                  <span className="device-summary-icon"><Cpu size={18} /></span>
                  <div>
                    <div className="device-summary-name">{ticket.device_name}</div>
                    <div className="device-summary-meta">
                      {ticket.device_type} · Asset {ticket.device_tag}
                    </div>
                  </div>
                  <span className="badge badge-blue" style={{ marginLeft: "auto" }}>Student device</span>
                </div>
              ) : null}

              {ticket.resolution ? (
                <div className="resolution-box">
                  <div className="resolution-head">
                    <CheckCircle2 size={14} />
                    Resolution
                  </div>
                  <p className="resolution-text">{ticket.resolution}</p>
                </div>
              ) : null}

              <div className="detail-meta" style={{ marginTop: 18, paddingTop: 15, borderTop: "1px solid var(--line)" }}>
                <span className="tiny muted">
                  <CalendarClock size={12} style={{ display: "inline", marginRight: 4, verticalAlign: "-1px" }} />
                  Opened {fmtDateTime(ticket.created_at)}
                </span>
                <span className="tiny muted">·</span>
                <span className="tiny muted">Response target {fmtDateTime(ticket.due_at)}</span>
                {ticket.closed_at ? (
                  <>
                    <span className="tiny muted">·</span>
                    <span className="tiny muted">Closed {fmtDateTime(ticket.closed_at)}</span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Conversation</div>
                <div className="card-sub">
                  {comments.length ? `${comments.length} ${comments.length === 1 ? "update" : "updates"} on this request` : "No replies yet"}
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
                        {comment.is_internal ? (
                          <span className="badge badge-amber" style={{ height: 17, fontSize: 8.5 }}>
                            <Lock size={9} /> Internal
                          </span>
                        ) : null}
                      </div>
                      <div className={`comment-text ${comment.is_internal ? "comment-internal" : ""}`}>{comment.body}</div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="muted small" style={{ padding: "8px 0 4px" }}>
                  Start the conversation with an update, question, or resolution note.
                </p>
              )}

              <form action={addTicketCommentAction} className="comment-form" style={{ marginTop: 8 }}>
                <input type="hidden" name="ticketId" value={ticket.id} />
                <Avatar name={user.name} color={user.avatar_color} size="sm" />
                <div className="comment-input-wrap">
                  <textarea
                    name="body"
                    placeholder={
                      isPersonal
                        ? "Add more information for the team…"
                        : "Add a note, ask a question, or document what you found…"
                    }
                    required
                  />
                  <div className="comment-form-foot">
                    {showInternal ? (
                      <label className="tiny" style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--muted)" }}>
                        <input type="checkbox" name="internal" style={{ accentColor: "var(--brand)" }} />
                        Internal note (team + admins only)
                      </label>
                    ) : (
                      <span className="tiny muted">Your team can see this update.</span>
                    )}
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
                <div className="card-title">History & automation</div>
                <div className="card-sub">Every action, assignment, and status change</div>
              </div>
              <ActivityIcon size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="card-pad">
              <div className="timeline">
                {activity.map((item, index) => (
                  <div className="timeline-item" key={item.id}>
                    <div className="timeline-rail">
                      <span className={`timeline-dot kind-${item.kind}`}>{ACTIVITY_ICONS[item.kind] ?? <CircleDot size={12} />}</span>
                      {index < activity.length - 1 ? <span className="timeline-line" /> : null}
                    </div>
                    <div className="timeline-content">
                      <div className="timeline-text">
                        <strong>{item.actor_name ?? "CampusDesk automation"}</strong>{" "}
                        {item.message}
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
          {canWork ? (
            <>
              <div className="aside-card accent">
                <div className="section-head">
                  <div className="section-title">Assignment</div>
                  <UserPlus size={15} style={{ color: "var(--brand)" }} />
                </div>
                <div className="assignment-current">
                  {ticket.assignee_name ? (
                    <>
                      <Avatar name={ticket.assignee_name} color={ticket.assignee_color ?? "#64748b"} size="sm" />
                      <div style={{ minWidth: 0 }}>
                        <div className="person-name">{ticket.assignee_name}</div>
                        <div className="person-sub">Assigned staff</div>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="avatar avatar-sm" style={{ background: ticket.team_color ?? "#94a3b8" }}>
                        {ticket.team_name?.charAt(0) ?? "?"}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="person-name">{ticket.team_name ?? "No team yet"}</div>
                        <div className="person-sub">Team queue · no individual owner</div>
                      </div>
                    </>
                  )}
                </div>

                {!ticket.assigned_to_id && (["SYSTEM_ADMIN", "DISTRICT_ADMIN", "BUILDING_ADMIN"].includes(user.role) || isWorkRole(user.role)) ? (
                  <form action={claimTicketAction} style={{ marginTop: 8 }}>
                    <input type="hidden" name="ticketId" value={ticket.id} />
                    <SubmitButton className="btn btn-primary btn-sm btn-block" pendingText="Claiming…">
                      Claim this {ticket.product === "TICKET" ? "ticket" : "work order"}
                    </SubmitButton>
                  </form>
                ) : null}

                <form action={assignTicketAction} className="assignment-form" style={{ marginTop: 10 }}>
                  <input type="hidden" name="ticketId" value={ticket.id} />
                  <label className="field-label" htmlFor="teamId">Team</label>
                  <select id="teamId" name="teamId" className="select" defaultValue={ticket.assigned_team_id ?? ""}>
                    <option value="">No team</option>
                    {teams.map((team) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                  <label className="field-label" htmlFor="assigneeId">Assignee</label>
                  <select id="assigneeId" name="assigneeId" className="select" defaultValue={ticket.assigned_to_id ?? ""}>
                    <option value="">Unassigned (team queue)</option>
                    {technicians.map((tech) => (
                      <option key={tech.id} value={tech.id}>{tech.name} — {tech.title}</option>
                    ))}
                  </select>
                  <SubmitButton className="btn btn-secondary btn-sm" pendingText="Saving…">Save assignment</SubmitButton>
                </form>
              </div>

              <div className="aside-card">
                <div className="section-head">
                  <div className="section-title">Status & resolution</div>
                  <ClipboardList size={15} style={{ color: "var(--muted)" }} />
                </div>
                <form action={updateTicketStatusAction} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <input type="hidden" name="ticketId" value={ticket.id} />
                  <select name="status" className="select" defaultValue={ticket.status}>
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In progress</option>
                    <option value="ON_HOLD">On hold</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                  <textarea
                    name="resolution"
                    className="textarea"
                    style={{ minHeight: 72, fontSize: 12 }}
                    placeholder="Resolution notes (optional, visible to requester)"
                    defaultValue={ticket.resolution ?? ""}
                  />
                  <SubmitButton className="btn btn-primary btn-sm" pendingText="Updating…">Update status</SubmitButton>
                </form>

                <div className="form-section" style={{ marginTop: 13, paddingTop: 12 }}>
                  <div className="field-label" style={{ marginBottom: 6 }}>Priority</div>
                  <form action={updateTicketPriorityAction} className="inline-form">
                    <input type="hidden" name="ticketId" value={ticket.id} />
                    <select name="priority" defaultValue={ticket.priority} style={{ flex: 1, maxWidth: "none" }}>
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                    <SubmitButton className="btn btn-secondary btn-sm" pendingText="…">Set</SubmitButton>
                  </form>
                </div>
              </div>
            </>
          ) : (
            <div className="aside-card accent">
              <div className="section-head">
                <div className="section-title">Your request</div>
                <ShieldCheck size={15} style={{ color: "var(--brand)" }} />
              </div>
              <div className="detail-list">
                <div className="detail-row">
                  <span className="detail-label">Status</span>
                  <span className="detail-value"><StatusBadge status={ticket.status} /></span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Team</span>
                  <span className="detail-value">{ticket.team_name ?? "Awaiting triage"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Assignee</span>
                  <span className="detail-value">{ticket.assignee_name ?? "Team queue"}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Target</span>
                  <span className="detail-value">{fmtDate(ticket.due_at)}</span>
                </div>
              </div>
              <div className="notice notice-blue" style={{ marginTop: 10, fontSize: 10.8 }}>
                <Sparkles size={13} className="notice-icon" />
                <span>Add a comment below if you have more details or a question.</span>
              </div>
            </div>
          )}

          <div className="aside-card">
            <div className="section-head">
              <div className="section-title">Requested by</div>
              <Building2 size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="person-card" style={{ paddingTop: 0 }}>
              <Avatar name={ticket.requester_name} color={ticket.requester_color} />
              <div style={{ minWidth: 0 }}>
                <div className="person-name">{ticket.requester_name}</div>
                <div className="person-sub">{ROLE_META[ticket.requester_role].label}</div>
              </div>
            </div>
            <div className="detail-list">
              <div className="detail-row">
                <span className="detail-label">Building</span>
                <span className="detail-value">{ticket.building_name}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Location</span>
                <span className="detail-value">{ticket.location || "Not specified"}</span>
              </div>
              {ticket.entrance_name ? (
                <div className="detail-row">
                  <span className="detail-label">Entrance</span>
                  <span className="detail-value">{ticket.entrance_name}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="aside-card">
            <div className="section-head">
              <div className="section-title">Routing</div>
              <Route size={15} style={{ color: "var(--muted)" }} />
            </div>
            {rule ? (
              <>
                <div className="notice notice-green" style={{ fontSize: 10.8 }}>
                  <Sparkles size={13} className="notice-icon" />
                  <span>Automatically matched by <strong>{rule.name}</strong>.</span>
                </div>
                <div className="detail-list" style={{ marginTop: 4 }}>
                  <div className="detail-row">
                    <span className="detail-label">Team</span>
                    <span className="detail-value">{rule.target_team_name}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Rule order</span>
                    <span className="detail-value mono">#{rule.sort_order}</span>
                  </div>
                </div>
              </>
            ) : (
              <p className="muted small">This request was not matched to an automation rule.</p>
            )}
          </div>

          <div className="aside-card">
            <div className="section-head">
              <div className="section-title">Reference</div>
              <Hash size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="detail-list">
              <div className="detail-row">
                <span className="detail-label">Number</span>
                <span className="detail-value mono">{ticket.number}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Category</span>
                <span className="detail-value">{ticket.category}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Priority</span>
                <span className="detail-value">{PRIORITY_META[ticket.priority].label} · {PRIORITY_META[ticket.priority].sla}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Created</span>
                <span className="detail-value">{fmtDate(ticket.created_at)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Updated</span>
                <span className="detail-value">{relativeTime(ticket.updated_at)}</span>
              </div>
              {ticket.closed_at ? (
                <div className="detail-row">
                  <span className="detail-label">Closed</span>
                  <span className="detail-value">{fmtDate(ticket.closed_at)}</span>
                </div>
              ) : null}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
