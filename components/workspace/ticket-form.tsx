"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock3,
  Cpu,
  Loader2,
  Lock,
  MapPin,
  Route,
  Sparkles,
  Ticket,
  TriangleAlert,
} from "lucide-react";
import { createTicketAction } from "@/lib/actions/tickets";
import type { Product, Priority, RoutingRule, Team, TicketTemplate } from "@/lib/types";
import { PRIORITY_META, PRODUCT_META } from "@/lib/types";
import { findRoute } from "@/lib/routing-engine";

interface DeviceOption {
  id: string;
  name: string;
  asset_tag: string;
  device_type: string;
}

interface EntranceOption {
  id: string;
  building_id: string;
  name: string;
  description: string;
}

export function TicketForm({
  product,
  role,
  fixedBuilding,
  buildings,
  categories,
  devices,
  entrances,
  rules,
  teams,
  templates,
  defaultPriority = "MEDIUM",
}: {
  product: "TICKET" | "WORK_ORDER";
  role: string;
  fixedBuilding: { id: string; name: string } | null;
  buildings: { id: string; name: string }[];
  categories: readonly string[];
  devices: DeviceOption[];
  entrances: EntranceOption[];
  rules: RoutingRule[];
  teams: Team[];
  templates: TicketTemplate[];
  defaultPriority?: Priority;
}) {
  const [state, formAction, pending] = useActionState(createTicketAction, {} as { error?: string });
  const [buildingId, setBuildingId] = useState(fixedBuilding?.id ?? buildings[0]?.id ?? "");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState<Priority>(role === "STUDENT" ? "MEDIUM" : defaultPriority);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deviceId, setDeviceId] = useState(devices[0]?.id ?? "");
  const [location, setLocation] = useState("");
  const [entranceId, setEntranceId] = useState("");
  const [templateId, setTemplateId] = useState("");

  const meta = PRODUCT_META[product];
  const isStudent = role === "STUDENT";

  function applyTemplate(id: string) {
    setTemplateId(id);
    const template = templates.find((item) => item.id === id);
    if (!template) return;
    setTitle(template.title);
    setDescription(template.description);
    setCategory(template.category);
    if (!isStudent) setPriority(template.priority);
  }
  const selectedDevice = devices.find((d) => d.id === deviceId);
  const buildingEntrances = entrances.filter((entrance) => entrance.building_id === buildingId);

  const match = useMemo(() => {
    if (!buildingId || !category || !title.trim()) return null;
    return findRoute(rules, { buildingId, category, priority, title, description });
  }, [buildingId, category, priority, title, description, rules]);

  const matchedTeam = match ? teams.find((t) => t.id === match.target_team_id) : null;
  const sla = PRIORITY_META[priority].sla;

  return (
    <form action={formAction} className="request-layout">
      <input type="hidden" name="product" value={product} />

      <div className="stack">
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">{product === "TICKET" ? "Tell us what is happening" : "Describe the repair"}</div>
              <div className="card-sub">Clear details help the team resolve it on the first visit.</div>
            </div>
            <span className="badge badge-outline">{meta.singular} request</span>
          </div>
          <div className="card-pad">
            {state?.error ? (
              <div className="notice notice-red" style={{ marginBottom: 15 }}>
                <AlertCircle size={15} className="notice-icon" />
                <span>{state.error}</span>
              </div>
            ) : null}

            <div className="form-grid">
              {templates.length ? (
                <div className="field full">
                  <label className="field-label" htmlFor="templateId">Start from a template</label>
                  <select
                    id="templateId"
                    className="select"
                    value={templateId}
                    onChange={(event) => applyTemplate(event.target.value)}
                  >
                    <option value="">Blank request</option>
                    {templates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name} · {template.category}
                      </option>
                    ))}
                  </select>
                  <span className="field-hint">
                    Templates pre-fill the summary, details, category, and priority. You can edit anything.
                  </span>
                </div>
              ) : null}

              {isStudent ? (
                <>
                  <div className="field full">
                    <label className="field-label" htmlFor="deviceId">
                      School device <span className="req">*</span>
                    </label>
                    {devices.length ? (
                      <>
                        <select
                          id="deviceId"
                          name="deviceId"
                          className="select"
                          value={deviceId}
                          onChange={(e) => setDeviceId(e.target.value)}
                          required
                        >
                          {devices.map((device) => (
                            <option key={device.id} value={device.id}>
                              {device.name} · {device.device_type}
                            </option>
                          ))}
                        </select>
                        <span className="field-hint">
                          Only devices assigned to you are shown. The asset tag is added automatically.
                        </span>
                      </>
                    ) : (
                      <div className="notice notice-amber">
                        <TriangleAlert size={15} className="notice-icon" />
                        <span>
                          No devices are assigned to your account yet. Ask your school office to assign a
                          device, then come back to submit a ticket.
                        </span>
                      </div>
                    )}
                  </div>

                  {selectedDevice ? (
                    <div className="device-summary full">
                      <span className="device-summary-icon"><Cpu size={18} /></span>
                      <div>
                        <div className="device-summary-name">{selectedDevice.name}</div>
                        <div className="device-summary-meta">
                          {selectedDevice.device_type} · Asset {selectedDevice.asset_tag}
                        </div>
                      </div>
                      <span className="badge badge-green" style={{ marginLeft: "auto" }}>
                        <CheckCircle2 size={11} /> Assigned to you
                      </span>
                    </div>
                  ) : null}
                </>
              ) : null}

              <div className="field full">
                <label className="field-label" htmlFor="title">
                  Short summary <span className="req">*</span>
                </label>
                <input
                  id="title"
                  name="title"
                  className="input"
                  placeholder={
                    product === "TICKET"
                      ? "e.g. Projector in Room 12 won't connect"
                      : "e.g. Water leak under the second-floor sink"
                  }
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  required
                />
                <span className="field-hint">One sentence is perfect — you can add details below.</span>
              </div>

              <div className="field full">
                <label className="field-label" htmlFor="description">
                  What&apos;s happening? <span className="req">*</span>
                </label>
                <textarea
                  id="description"
                  name="description"
                  className="textarea"
                  placeholder={
                    product === "TICKET"
                      ? "What did you try? When did it start? Who is affected? Any error messages?"
                      : "Where is the issue? Is the area safe? Has it gotten worse? Any access instructions?"
                  }
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="category">
                  Category <span className="req">*</span>
                </label>
                <select
                  id="category"
                  name="category"
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                >
                  <option value="">Select a category…</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="location">
                  {product === "TICKET" ? "Room / location" : "Location on campus"}
                </label>
                <div style={{ position: "relative" }}>
                  <MapPin
                    size={14}
                    style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }}
                  />
                  <input
                    id="location"
                    name="location"
                    className="input"
                    style={{ paddingLeft: 32 }}
                    placeholder={product === "TICKET" ? "Room 12, Library…" : "Building B, restroom…"}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="buildingId">
                  Building <span className="req">*</span>
                </label>
                {fixedBuilding ? (
                  <>
                    <input type="hidden" name="buildingId" value={fixedBuilding.id} />
                    <div className="input locked-field">
                      <Building2 size={14} />
                      {fixedBuilding.name}
                      <Lock size={12} style={{ marginLeft: "auto", color: "var(--muted-light)" }} />
                    </div>
                    <span className="field-hint">Requests are limited to your assigned building.</span>
                  </>
                ) : (
                  <select
                    id="buildingId"
                    name="buildingId"
                    className="select"
                    value={buildingId}
                    onChange={(e) => {
                      setBuildingId(e.target.value);
                      setEntranceId("");
                    }}
                    required
                  >
                    <option value="">Select a building…</option>
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                )}
              </div>

              {!isStudent ? (
                <div className="field">
                  <label className="field-label" htmlFor="entranceId">Entrance / access point</label>
                  <select
                    id="entranceId"
                    name="entranceId"
                    className="select"
                    value={entranceId}
                    onChange={(e) => setEntranceId(e.target.value)}
                    disabled={!buildingEntrances.length}
                  >
                    <option value="">Not specified</option>
                    {buildingEntrances.map((entrance) => (
                      <option key={entrance.id} value={entrance.id}>{entrance.name}</option>
                    ))}
                  </select>
                  <span className="field-hint">
                    {buildingEntrances.length
                      ? "Optional. Helps the team know which entrance or access point to use."
                      : "No entrances have been configured for this building yet."}
                  </span>
                </div>
              ) : null}

              <div className="field">
                <label className="field-label" htmlFor="priority">
                  Priority
                </label>
                {isStudent ? (
                  <div className="input locked-field">
                    <span className="priority priority-medium"><span className="priority-dot" /> Routine</span>
                    <span className="tiny muted" style={{ marginLeft: "auto" }}>Set by the tech team</span>
                  </div>
                ) : (
                  <>
                    <select
                      id="priority"
                      name="priority"
                      className="select"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as Priority)}
                    >
                      <option value="LOW">Low — no disruption</option>
                      <option value="MEDIUM">Medium — affects daily work</option>
                      <option value="HIGH">High — blocking instruction</option>
                      <option value="URGENT">Urgent — safety or campus-wide</option>
                    </select>
                    <span className="field-hint">Target response: {sla}.</span>
                  </>
                )}
              </div>
            </div>

            <div className="form-actions">
              <Link href={meta.href} className="btn btn-ghost">Cancel</Link>
              <button type="submit" className="btn btn-primary btn-lg" disabled={pending || (isStudent && !devices.length)}>
                {pending ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                {pending ? "Submitting…" : `Submit ${meta.singular.toLowerCase()}`}
                {!pending ? <ArrowRight size={15} /> : null}
              </button>
            </div>
          </div>
        </div>
      </div>

      <aside className="stack request-aside">
        <div className="aside-card accent">
          <div className="section-head">
            <div className="section-title">Routing preview</div>
            <Route size={15} style={{ color: "var(--brand)" }} />
          </div>
          {match && matchedTeam ? (
            <div>
              <div className="route-team">
                <span className="route-team-mark" style={{ background: matchedTeam.color }}>
                  {matchedTeam.name.charAt(0)}
                </span>
                <div>
                  <div className="route-team-name">{matchedTeam.name}</div>
                  <div className="route-team-rule">Matched “{match.name}”</div>
                </div>
              </div>
              <div className="notice notice-green" style={{ marginTop: 11, fontSize: 10.8 }}>
                <CheckCircle2 size={13} className="notice-icon" />
                <span>This request will be assigned to the team queue automatically.</span>
              </div>
            </div>
          ) : (
            <div className="muted small" style={{ lineHeight: 1.55 }}>
              Choose a building, category, and title to preview the team this request will route to.
            </div>
          )}
        </div>

        <div className="aside-card">
          <div className="section-head">
            <div className="section-title">What happens next</div>
            <Clock3 size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="next-steps">
            <div className="next-step">
              <span className="next-step-dot">1</span>
              <div>
                <div className="next-step-title">Auto-routing</div>
                <div className="next-step-text">Your request is matched to the right team instantly.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot">2</span>
              <div>
                <div className="next-step-title">Triage & ownership</div>
                <div className="next-step-text">The assigned team reviews impact, priority, and ownership.</div>
              </div>
            </div>
            <div className="next-step">
              <span className="next-step-dot">3</span>
              <div>
                <div className="next-step-title">Updates & resolution</div>
                <div className="next-step-text">You&apos;ll see every status change and note in your history.</div>
              </div>
            </div>
          </div>
          <div className="sla-chip">
            <Clock3 size={13} />
            <span>Target response</span>
            <strong>{sla}</strong>
          </div>
        </div>

        <div className="aside-card">
          <div className="section-title" style={{ marginBottom: 7 }}>Requesting for</div>
          <div className="person-card" style={{ borderBottom: 0, paddingTop: 0 }}>
            <span className="avatar" style={{ background: "#0d6b54" }}>
              {isStudent ? "ST" : "ME"}
            </span>
            <div>
              <div className="person-name">{fixedBuilding ? fixedBuilding.name : "Selected building"}</div>
              <div className="person-sub">
                {isStudent ? "Student device support" : product === "TICKET" ? "Technology support" : "Facilities support"}
              </div>
            </div>
          </div>
        </div>

        <div className="aside-card" style={{ background: "var(--surface-soft)" }}>
          <div className="row" style={{ alignItems: "flex-start", gap: 8 }}>
            <Ticket size={15} style={{ color: "var(--muted)", marginTop: 1 }} />
            <div className="tiny muted" style={{ lineHeight: 1.5 }}>
              Every request gets a tracking number. You can follow its full timeline from{" "}
              <Link href="/my-requests" style={{ color: "var(--brand)", fontWeight: 600 }}>My requests</Link>.
            </div>
          </div>
        </div>
      </aside>
    </form>
  );
}
