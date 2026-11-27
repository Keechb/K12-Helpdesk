"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Sparkles } from "lucide-react";
import { loginAction } from "@/lib/actions/auth";
import { ROLE_META, type Role } from "@/lib/types";

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  role: Role;
  title: string;
  color: string;
}

const ROLE_BADGE: Record<Role, string> = {
  SYSTEM_ADMIN: "violet",
  DISTRICT_ADMIN: "blue",
  BUILDING_ADMIN: "teal",
  IT_ADMIN: "blue",
  IT_TECHNICIAN: "cyan",
  MAINTENANCE_TECHNICIAN: "amber",
  CUSTODIAN: "green",
  MECHANIC: "orange",
  GROUNDSKEEPER: "lime",
  STAFF: "green",
  STUDENT: "pink",
};

export function LoginForm({
  demos,
  demoMode,
  totalAccounts,
  setupRequired,
  emailPlaceholder,
}: {
  demos: DemoAccount[];
  demoMode: boolean;
  totalAccounts: number;
  setupRequired: boolean;
  emailPlaceholder: string;
}) {
  const systemAdmin = demos.find((d) => d.role === "SYSTEM_ADMIN");
  const [email, setEmail] = useState(systemAdmin?.email ?? "");
  const [password, setPassword] = useState(systemAdmin ? "demo1234" : "");
  const [selected, setSelected] = useState(systemAdmin?.id ?? "");
  const [showPassword, setShowPassword] = useState(false);
  const [state, formAction, pending] = useActionState(loginAction, {} as { error?: string });

  function pickDemo(demo: DemoAccount) {
    setEmail(demo.email);
    setPassword("demo1234");
    setSelected(demo.id);
  }

  return (
    <>
      <form action={formAction} className="login-form">
        {setupRequired ? (
          <div className="login-setup" role="status">
            <strong>This helpdesk has no accounts yet.</strong>
            <span>
              Create the first administrator on the server with <code>npm run admin:create</code>,
              then reload this page. See DEPLOYMENT.md for the exact command. Please create the first
              administrator before exposing the helpdesk to the network.
            </span>
          </div>
        ) : null}
        {state?.error ? (
          <div className="login-error" role="alert">
            <AlertCircle size={14} style={{ flex: "none", marginTop: 1 }} />
            <span>{state.error}</span>
          </div>
        ) : null}

        <div className="field">
          <label className="field-label" htmlFor="email">
            District email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            className="input"
            placeholder={emailPlaceholder}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setSelected("");
            }}
            required
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="password">
            Password
          </label>
          <div className="password-field">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className="input"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{ paddingRight: 42 }}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        <button className="btn btn-primary btn-lg btn-block login-submit" type="submit" disabled={pending}>
          {pending ? <Loader2 size={16} className="spin" /> : null}
          {pending ? "Signing in…" : "Sign in to CampusDesk"}
          {!pending ? <ArrowRight size={16} /> : null}
        </button>
      </form>

      {demoMode ? (
        <>
          <div className="login-divider">Or explore with a demo role</div>

          <div className="demo-grid">
            {demos.map((demo) => (
              <button
                key={demo.id}
                type="button"
                className={`demo-account ${selected === demo.id ? "selected" : ""}`}
                onClick={() => pickDemo(demo)}
              >
                <span
                  className="avatar avatar-sm"
                  style={{ background: demo.color, border: "0" }}
                  aria-hidden="true"
                >
                  {demo.name
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <span style={{ minWidth: 0 }}>
                  <span className="demo-name" style={{ display: "block" }}>
                    {demo.name}
                  </span>
                  <span className="demo-role" style={{ display: "block" }}>
                    {demo.title}
                  </span>
                </span>
                <span
                  className={`badge badge-${ROLE_BADGE[demo.role]}`}
                  style={{ marginLeft: "auto", fontSize: 8.5, height: 17, padding: "0 6px" }}
                >
                  {ROLE_META[demo.role].short}
                </span>
              </button>
            ))}
          </div>

          <div className="demo-hint">
            <Sparkles size={12} />
            <span>
              Every demo account uses the password <strong className="mono">demo1234</strong>. Pick a role to
              see its scoped view.
            </span>
          </div>

          <div className="demo-directory-link">
            <Link href="/switch-account">
              Browse all {totalAccounts} district accounts <ArrowRight size={12} />
            </Link>
          </div>
        </>
      ) : null}
    </>
  );
}
