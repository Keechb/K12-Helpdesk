"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  Search,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { switchDemoAccountAction } from "@/lib/actions/auth";
import { ROLE_META, ROLES, type Role } from "@/lib/types";
import { Avatar } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";

export interface DirectoryUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  roles: Role[];
  title: string;
  building_id: string;
  building_name: string;
  avatar_color: string;
}

export function DemoDirectory({
  users,
  buildings,
  currentId,
}: {
  users: DirectoryUser[];
  buildings: { id: string; name: string; code: string }[];
  currentId: string | null;
}) {
  const [query, setQuery] = useState("");
  const [building, setBuilding] = useState("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((user) => {
      if (building !== "all" && user.building_id !== building) return false;
      if (!q) return true;
      return `${user.name} ${user.email} ${user.title} ${user.building_name}`.toLowerCase().includes(q);
    });
  }, [users, query, building]);

  const grouped = useMemo(() => {
    const roleRank = (role: Role) => ROLES.indexOf(role);
    return buildings
      .map((b) => ({
        building: b,
        users: filtered
          .filter((u) => u.building_id === b.id)
          .sort((a, b2) => roleRank(a.role) - roleRank(b2.role) || a.name.localeCompare(b2.name)),
      }))
      .filter((group) => group.users.length > 0);
  }, [filtered, buildings]);

  return (
    <div className="directory-page">
      <div className="directory-wrap">
        <div className="directory-top">
          <Link href="/login" className="directory-brand">
            <span className="brand-mark">
              <GraduationCap size={21} strokeWidth={2.2} />
            </span>
            <span>
              <span className="brand-name" style={{ display: "block", color: "var(--ink)" }}>CampusDesk</span>
              <span className="brand-sub" style={{ display: "block", color: "var(--muted)" }}>South Glens Falls CSD</span>
            </span>
          </Link>
          <div className="directory-actions">
            <ThemeToggle />
            <Link href={currentId ? "/tickets" : "/login"} className="btn btn-secondary">
              <ArrowLeft size={15} /> {currentId ? "Back to workspace" : "Back to sign in"}
            </Link>
          </div>
        </div>

        <div className="directory-head">
          <div className="page-kicker"><Users size={13} /> Demo account directory</div>
          <h1 className="directory-title">Sign in as anyone in the district.</h1>
          <p className="directory-sub">
            Every account below uses the password <strong className="mono">demo1234</strong>, or you can
            use these cards to switch instantly while testing. Choose a building, then pick a role to see
            exactly what that person sees.
          </p>
          <div className="notice notice-blue" style={{ marginTop: 14, width: "fit-content" }}>
            <ShieldCheck size={15} className="notice-icon" />
            <span>Demo environment — these sign-in cards skip the password and are not for production use.</span>
          </div>
        </div>

        <div className="directory-controls">
          <label className="directory-search">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, role, title, or email…"
              aria-label="Search demo accounts"
            />
          </label>
          <div className="directory-chips">
            <button
              type="button"
              className={`building-chip ${building === "all" ? "active" : ""}`}
              onClick={() => setBuilding("all")}
            >
              All locations <span>{users.length}</span>
            </button>
            {buildings.map((b) => {
              const count = users.filter((u) => u.building_id === b.id).length;
              return (
                <button
                  key={b.id}
                  type="button"
                  className={`building-chip ${building === b.id ? "active" : ""}`}
                  onClick={() => setBuilding(b.id)}
                >
                  {b.name} <span>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {grouped.length ? (
          grouped.map((group) => (
            <section className="directory-section" key={group.building.id}>
              <div className="directory-section-head">
                <div>
                  <div className="directory-section-title">{group.building.name}</div>
                  <div className="directory-section-sub">{group.building.code} · {group.users.length} accounts</div>
                </div>
                <span className="badge badge-outline">{group.users.length}</span>
              </div>
              <div className="directory-grid">
                {group.users.map((user) => (
                  <form action={switchDemoAccountAction} key={user.id}>
                    <input type="hidden" name="userId" value={user.id} />
                    <button type="submit" className={`directory-card ${currentId === user.id ? "current" : ""}`}>
                      <Avatar name={user.name} color={user.avatar_color} />
                      <span className="directory-card-main">
                        <span className="directory-card-name">
                          {user.name}
                          {currentId === user.id ? <span className="badge badge-green" style={{ height: 17, fontSize: 8.5 }}>Current</span> : null}
                        </span>
                        <span className="directory-card-title">{user.title}</span>
                        <span className="directory-card-email">{user.email}</span>
                      </span>
                      <span className="directory-card-side">
                        <span className="directory-role-badges">
                          {user.roles.map((role) => (
                            <span key={role} className={`badge badge-${ROLE_META[role].tone}`}>
                              {ROLE_META[role].label}
                            </span>
                          ))}
                        </span>
                        <span className="directory-signin">Sign in <ArrowRight size={12} /></span>
                      </span>
                    </button>
                  </form>
                ))}
              </div>
            </section>
          ))
        ) : (
          <div className="card" style={{ padding: 8 }}>
            <div className="empty-state">
              <div className="empty-icon"><UserRound size={21} /></div>
              <div className="empty-title">No accounts match</div>
              <p className="empty-text">Try a different name or clear the building filter.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
