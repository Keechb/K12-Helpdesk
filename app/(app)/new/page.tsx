import Link from "next/link";
import { ArrowRight, Building2, CalendarPlus, ClipboardList, Globe2, Plus, Sparkles, Ticket, Wrench } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { canCreateProduct, getBuildingsForUser, getUserProducts } from "@/lib/permissions";
import { PRODUCT_META, type Product } from "@/lib/types";
import { PRODUCT_STYLES } from "@/components/ui";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "New Request · CampusDesk" };

const DETAILS: Record<Product, { includes: string[]; hint: string }> = {
  TICKET: {
    includes: ["Device repair", "Software access", "Network & Wi-Fi", "Printing", "Classroom AV"],
    hint: "For anything technology-related in teaching, learning, or school operations.",
  },
  WORK_ORDER: {
    includes: ["HVAC & plumbing", "Electrical", "Grounds", "Furniture & locks", "Safety hazards"],
    hint: "For building repairs, facilities issues, and maintenance across campus.",
  },
  EVENT: {
    includes: ["Space requests", "Family nights", "Staff events", "Athletics", "Board meetings"],
    hint: "For scheduling a space and coordinating setup, AV, and custodial support.",
  },
};

export default async function NewRequestPage() {
  const user = await requireUser();
  const products = getUserProducts(user).filter((product) => canCreateProduct(user, product));
  const buildings = getBuildingsForUser(user).filter((building) => building.website_url);

  return (
    <div className="fade-in">
      <PageHeader
        kicker="Start here"
        icon={<Plus size={13} />}
        title="What do you need help with?"
        description="Choose the workspace that fits your request. CampusDesk routes it to the right team automatically — no need to know who handles what."
        actions={
          <Link href="/my-requests" className="btn btn-secondary">
            <ClipboardList size={15} /> My requests
          </Link>
        }
      />

      {products.length ? (
        <div className="request-choice-grid">
          {products.map((product) => {
            const meta = PRODUCT_META[product];
            const style = PRODUCT_STYLES[product];
            const Icon = style.icon;
            const details = DETAILS[product];
            return (
              <Link key={product} href={`${meta.href}/new`} className="request-choice">
                <div className="request-choice-top">
                  <span className="request-choice-icon" style={{ background: style.soft, color: style.color }}>
                    <Icon size={22} />
                  </span>
                  <span className="request-choice-arrow"><ArrowRight size={16} /></span>
                </div>
                <div className="request-choice-title">{meta.label}</div>
                <p className="request-choice-desc">{details.hint}</p>
                <div className="request-choice-tags">
                  {details.includes.slice(0, 3).map((item) => (
                    <span key={item} className="condition-pill">{item}</span>
                  ))}
                  {details.includes.length > 3 ? (
                    <span className="condition-pill">+{details.includes.length - 3} more</span>
                  ) : null}
                </div>
                <div className="request-choice-cta" style={{ color: style.color }}>
                  New {meta.singular.toLowerCase()} <ArrowRight size={13} />
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="notice notice-amber">
          Your account doesn&apos;t have permission to submit requests yet. Contact a system admin.
        </div>
      )}

      <div className="overview-grid">
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Not sure which one to pick?</div>
              <div className="card-sub">A quick guide to the three workspaces</div>
            </div>
            <Sparkles size={15} style={{ color: "var(--brand)" }} />
          </div>
          <div className="card-pad">
            <div className="detail-list">
              <div className="detail-row">
                <span className="detail-label" style={{ width: 120, display: "flex", gap: 6, alignItems: "center", color: PRODUCT_STYLES.TICKET.color }}>
                  <Ticket size={13} /> Technology
                </span>
                <span className="detail-value left">
                  A laptop, Chromebook, projector, login, printer, or network problem.
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label" style={{ width: 120, display: "flex", gap: 6, alignItems: "center", color: PRODUCT_STYLES.WORK_ORDER.color }}>
                  <Wrench size={13} /> Maintenance
                </span>
                <span className="detail-value left">
                  A repair, leak, temperature issue, safety concern, or grounds request.
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label" style={{ width: 120, display: "flex", gap: 6, alignItems: "center", color: PRODUCT_STYLES.EVENT.color }}>
                  <CalendarPlus size={13} /> Events
                </span>
                <span className="detail-value left">
                  A space request for a meeting, family night, performance, or athletic event.
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="aside-card accent">
            <div className="section-title" style={{ marginBottom: 5 }}>Every request, one trail</div>
            <p className="muted small" style={{ lineHeight: 1.55 }}>
              Each submission gets a tracking number, an automatic team assignment, and a full activity
              history. You can always find it in <Link href="/my-requests" style={{ color: "var(--brand)", fontWeight: 600 }}>My requests</Link>.
            </p>
            <div className="next-steps" style={{ marginTop: 12 }}>
              <div className="next-step">
                <span className="next-step-dot">1</span>
                <div>
                  <div className="next-step-title">Choose a workspace</div>
                  <div className="next-step-text">Pick technology, maintenance, or events.</div>
                </div>
              </div>
              <div className="next-step">
                <span className="next-step-dot">2</span>
                <div>
                  <div className="next-step-title">Describe the need</div>
                  <div className="next-step-text">A few details are enough to route it correctly.</div>
                </div>
              </div>
              <div className="next-step">
                <span className="next-step-dot">3</span>
                <div>
                  <div className="next-step-title">Follow the progress</div>
                  <div className="next-step-text">Comment, track status, and see the resolution.</div>
                </div>
              </div>
            </div>
          </div>

          {buildings.length ? (
            <div className="aside-card">
              <div className="section-head">
                <div className="section-title">Building websites</div>
                <Building2 size={15} style={{ color: "var(--muted)" }} />
              </div>
              <div className="building-resource-list">
                {buildings.map((building) => (
                  <div className="building-resource" key={building.id}>
                    <div className="building-resource-name">{building.name}</div>
                    <div className="building-resource-links">
                      {building.website_url ? (
                        <a href={building.website_url} target="_blank" rel="noreferrer" className="building-link">
                          <Globe2 size={13} /> Website
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
