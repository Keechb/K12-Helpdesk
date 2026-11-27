import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Compass,
  FileUp,
  LayoutTemplate,
  Layers,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getOnboardingProgress } from "@/lib/queries";
import { completeOnboardingAction } from "@/lib/actions/admin";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Getting Started · CampusDesk" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function GettingStartedPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const welcome = params.welcome === "1";
  const progress = getOnboardingProgress(user.id);

  const steps = [
    {
      key: "people",
      title: "Import your users",
      description:
        "Bring in staff, students, technicians, and administrators from a CSV file. You can start with a small group and add the rest later.",
      icon: Users,
      complete: progress.people > 0,
      count: `${progress.people} ${progress.people === 1 ? "person" : "people"} added`,
      href: "/admin/users/import",
      action: progress.people > 0 ? "Import more users" : "Import users",
      secondaryHref: "/admin/users",
      secondaryLabel: "Manage users",
    },
    {
      key: "locations",
      title: "Import building locations",
      description:
        "Add room numbers, alternate names, and floors so requesters can pick the right space and teams know exactly where to go.",
      icon: MapPin,
      complete: progress.locations > 0,
      count: `${progress.locations} ${progress.locations === 1 ? "location" : "locations"} imported`,
      href: "/admin/buildings/import-locations",
      action: progress.locations > 0 ? "Import more locations" : "Import locations",
      secondaryHref: "/admin/buildings",
      secondaryLabel: "View buildings",
    },
    {
      key: "permissions",
      title: "Review user permissions",
      description:
        "Set roles, home buildings, product access, and the buildings each IT or maintenance team member covers.",
      icon: ShieldCheck,
      complete: progress.permissions > 0,
      count: `${progress.permissions} ${progress.permissions === 1 ? "user has" : "users have"} scoped access`,
      href: "/admin/users",
      action: "Review permissions",
      secondaryHref: null,
      secondaryLabel: null,
    },
    {
      key: "teams",
      title: "Create your teams",
      description:
        "Build the teams that receive work — tech support, network operations, custodial, HVAC, grounds, and event setup.",
      icon: Layers,
      complete: progress.teams > 0,
      count: `${progress.teams} ${progress.teams === 1 ? "team" : "teams"} created`,
      href: "/admin/teams/new",
      action: progress.teams > 0 ? "Create another team" : "Create a team",
      secondaryHref: "/admin/teams",
      secondaryLabel: "View teams",
    },
    {
      key: "templates",
      title: "Make ticket templates",
      description:
        "Save the requests your district submits most often. Templates pre-fill the title, description, category, and priority for requesters.",
      icon: LayoutTemplate,
      complete: progress.templates > 0,
      count: `${progress.templates} ${progress.templates === 1 ? "template" : "templates"} available`,
      href: "/admin/templates",
      action: progress.templates > 0 ? "Manage templates" : "Create a template",
      secondaryHref: null,
      secondaryLabel: null,
    },
  ];

  const completed = steps.filter((step) => step.complete).length;
  const percent = Math.round((completed / steps.length) * 100);

  return (
    <div className="guide-page">
      <PageHeader
        kicker="Admin tutorial"
        icon={<Compass size={13} />}
        title="Getting started"
        description="A short guide to the setup work that makes CampusDesk feel like your district. Work through these at your own pace — progress updates automatically."
        actions={
          <Link href="/admin" className="btn btn-secondary">
            Back to admin <ArrowRight size={15} />
          </Link>
        }
      />

      {welcome ? (
        <div className="guide-welcome">
          <div className="guide-welcome-icon"><CalendarCheck2 size={20} /></div>
          <div>
            <div className="guide-welcome-title">Your district is ready.</div>
            <p>
              The administrator, district, and first building are in place. This guide covers the next five
              setup tasks so your team can start receiving work.
            </p>
          </div>
        </div>
      ) : null}

      <div className="guide-progress-card">
        <div className="guide-progress-head">
          <div>
            <div className="section-title">Setup progress</div>
            <div className="card-sub">{completed} of {steps.length} tasks complete</div>
          </div>
          <span className="guide-progress-percent">{percent}%</span>
        </div>
        <div className="guide-progress-track" aria-hidden="true">
          <span style={{ width: `${percent}%` }} />
        </div>
        <div className="guide-progress-foot">
          {user.onboarding_completed_at ? (
            <span className="badge badge-green"><CheckCircle2 size={11} /> Tutorial complete</span>
          ) : (
            <span className="tiny muted">Completed tasks check themselves off as you set things up.</span>
          )}
        </div>
      </div>

      <div className="guide-grid">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <div className={`guide-card ${step.complete ? "complete" : ""}`} key={step.key}>
              <div className="guide-card-top">
                <span className="guide-card-number">
                  {step.complete ? <Check size={15} /> : String(index + 1).padStart(2, "0")}
                </span>
                <span className="guide-card-icon"><Icon size={17} /></span>
                {step.complete ? <span className="badge badge-green"><span className="badge-dot" /> Done</span> : null}
              </div>
              <div className="guide-card-title">{step.title}</div>
              <p className="guide-card-desc">{step.description}</p>
              <div className="guide-card-count">{step.count}</div>
              <div className="guide-card-actions">
                <Link href={step.href} className="btn btn-primary btn-sm">
                  {step.action} <ArrowRight size={13} />
                </Link>
                {step.secondaryHref ? (
                  <Link href={step.secondaryHref} className="btn btn-ghost btn-sm">
                    {step.secondaryLabel}
                  </Link>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="guide-footer">
        <div>
          <div className="section-title">Ready to start using CampusDesk?</div>
          <p className="muted small" style={{ marginTop: 4 }}>
            You can return to this guide anytime from Admin → Getting started.
          </p>
        </div>
        {user.onboarding_completed_at ? (
          <span className="badge badge-green"><CheckCircle2 size={11} /> Completed</span>
        ) : (
          <div className="row">
            <Link href="/admin" className="btn btn-secondary">Skip for now</Link>
            <form action={completeOnboardingAction}>
              <button type="submit" className="btn btn-primary">
                <CheckCircle2 size={15} /> Finish tutorial
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="guide-resources">
        <div className="guide-resource">
          <span className="guide-resource-icon"><FileUp size={15} /></span>
          <div>
            <div className="guide-resource-title">Need the CSV formats?</div>
            <div className="guide-resource-sub">Download the user and location import templates.</div>
          </div>
          <a href="/users-template.csv" download className="card-link">Users CSV</a>
          <a href="/locations-template.csv" download className="card-link">Locations CSV</a>
        </div>
        <div className="guide-resource">
          <span className="guide-resource-icon"><Building2 size={15} /></span>
          <div>
            <div className="guide-resource-title">Add more buildings</div>
            <div className="guide-resource-sub">Create every campus, department, and district office you support.</div>
          </div>
          <Link href="/admin/buildings/new" className="card-link">Add building <ArrowRight size={12} /></Link>
        </div>
      </div>
    </div>
  );
}
