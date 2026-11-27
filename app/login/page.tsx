import { CalendarDays, GraduationCap, ShieldCheck, Ticket, Wrench } from "lucide-react";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getConfiguredDistrictName } from "@/lib/queries";
import { getEmailDomain, isDemoMode } from "@/lib/env";
import type { Role } from "@/lib/types";
import { LoginForm, type DemoAccount } from "./login-form";
import { ThemeToggle } from "@/components/theme-toggle";

export const dynamic = "force-dynamic";

const DEMO_IDS = ["u-heath-mccoy", "u-michele-whitley", "u-mike-huchro", "u-brett-keech", "u-steven-santiago", "u-theresa-lum", "u-allison-hudson", "u-jane-doe"];

export default async function LoginPage() {
  const current = await getCurrentUser();
  if (current) redirect("/tickets");

  const demoMode = isDemoMode();
  const db = getDb();
  const userTotal = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (!demoMode && userTotal.count === 0) redirect("/setup");
  const total = db.prepare("SELECT COUNT(*) AS count FROM users WHERE active = 1").get() as { count: number };
  const demoUsers = demoMode
    ? (db.prepare(
        `SELECT id, name, email, role, title, avatar_color FROM users WHERE id IN (${DEMO_IDS.map(() => "?").join(",")})`
      ).all(...DEMO_IDS) as { id: string; name: string; email: string; role: Role; title: string; avatar_color: string }[])
    : [];

  const order: Role[] = ["SYSTEM_ADMIN", "DISTRICT_ADMIN", "BUILDING_ADMIN", "IT_ADMIN", "IT_TECHNICIAN", "CUSTODIAN", "STAFF", "STUDENT"];
  const demos: DemoAccount[] = demoUsers
    .sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role))
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      title: u.title,
      color: u.avatar_color,
    }));
  const setupRequired = !demoMode && userTotal.count === 0;

  return (
    <div className="login-shell">
      <div className="auth-theme-toggle">
        <ThemeToggle />
      </div>
      <section className="login-brand">
        <div className="login-brand-inner">
          <div className="login-logo">
            <div className="brand-mark">
              <GraduationCap size={22} strokeWidth={2.2} />
            </div>
            <div>
              <div className="brand-name">CampusDesk</div>
              <div className="brand-sub">{getConfiguredDistrictName()}</div>
            </div>
          </div>

          <div className="login-eyebrow">
            <ShieldCheck size={13} />
            Education operations, connected
          </div>
          <h1 className="login-headline">
            Every campus.
            <br />
            One <em>calm</em> desk.
          </h1>
          <p className="login-copy">
            Technology tickets, maintenance work orders, and event scheduling in one place — with
            routing that sends every request to the right team the moment it arrives.
          </p>

          <div className="login-products">
            <div className="login-product">
              <div className="login-product-icon" style={{ background: "rgba(96, 141, 255, 0.16)", color: "#9db8ff" }}>
                <Ticket size={16} />
              </div>
              <div>
                <div className="login-product-title">Technology Tickets</div>
                <div className="login-product-sub">Devices, network, software, and classroom tech</div>
              </div>
            </div>
            <div className="login-product">
              <div className="login-product-icon" style={{ background: "rgba(242, 178, 74, 0.14)", color: "#f2c27a" }}>
                <Wrench size={16} />
              </div>
              <div>
                <div className="login-product-title">Maintenance Work Orders</div>
                <div className="login-product-sub">Facilities, HVAC, grounds, and safety repairs</div>
              </div>
            </div>
            <div className="login-product">
              <div className="login-product-icon" style={{ background: "rgba(160, 122, 255, 0.16)", color: "#c7adff" }}>
                <CalendarDays size={16} />
              </div>
              <div>
                <div className="login-product-title">Events</div>
                <div className="login-product-sub">Space requests, approvals, and setup coordination</div>
              </div>
            </div>
          </div>
        </div>

        <div className="login-brand-foot">
          <span>3 workspaces · 11 roles</span>
          <span>{demoMode ? "Demo environment" : "Self-hosted"}</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card fade-in">
          <h2 className="login-title">{setupRequired ? "Welcome" : "Welcome back"}</h2>
          <p className="login-sub">
            {setupRequired
              ? "Let's get your helpdesk set up and ready for your district."
              : "Sign in to see the requests, teams, and spaces you have access to."}
          </p>
          <LoginForm
            demos={demos}
            demoMode={demoMode}
            totalAccounts={total.count}
            setupRequired={!demoMode && total.count === 0}
            emailPlaceholder={`you@${getEmailDomain()}`}
          />
        </div>
      </section>
    </div>
  );
}
