"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  ClipboardList,
  Compass,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { logoutAction } from "@/lib/actions/auth";
import type { Product, Role } from "@/lib/types";
import { PRODUCTS, PRODUCT_META, ROLE_META } from "@/lib/types";
import { relativeTime } from "@/lib/format";
import { ProductGlyph, PRODUCT_STYLES } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";

export interface ShellNotification {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  tone: string;
  when: string;
}

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  roles: Role[];
  title: string;
  avatar_color: string;
  building_name: string | null;
}

const TONE_COLOR: Record<string, string> = {
  red: "#d92d20",
  blue: "#2563eb",
  amber: "#e58a1f",
  orange: "#c2410c",
  violet: "#7c3aed",
  gray: "#94a3b8",
  green: "#16a34a",
};

const NAV_LABEL: Record<Product, string> = {
  TICKET: "Tickets",
  WORK_ORDER: "Work Orders",
  EVENT: "Events",
};

function productFromPathname(pathname: string): Product | null {
  return (
    PRODUCTS.find(
      (product) => pathname === PRODUCT_META[product].href || pathname.startsWith(`${PRODUCT_META[product].href}/`),
    ) ?? null
  );
}

function useDismiss(active: boolean, action: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active) return;
    function handler(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) action();
    }
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") action();
    }
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", key);
    };
  }, [active, action]);
  return ref;
}

function ProductSwitcher({ products }: { products: Product[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const current = productFromPathname(pathname);
  const currentStyle = current ? PRODUCT_STYLES[current] : null;
  const CurrentIcon = currentStyle?.icon;

  return (
    <div className="dropdown" ref={ref}>
      <button
        type="button"
        className="product-switch"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Switch workspace"
      >
        <span
          className="product-switch-icon"
          style={{ background: currentStyle?.soft ?? "#eef2f6", color: currentStyle?.color ?? "#475569" }}
        >
          {CurrentIcon ? <CurrentIcon size={15} /> : <Layers size={15} />}
        </span>
        <span className="product-switch-text">
          <span className="product-switch-eyebrow">Workspace</span>
          <span className="product-switch-label">
            {current ? NAV_LABEL[current] : "All spaces"}
          </span>
        </span>
        <ChevronDown size={13} style={{ color: "var(--muted)" }} />
      </button>

      {open ? (
        <div className="dropdown-panel product-panel" role="menu">
          <div className="panel-head">
            <div>
              <div className="panel-title">Your workspaces</div>
              <div className="panel-sub">Switch between operating spaces</div>
            </div>
            <Layers size={15} style={{ color: "var(--muted)" }} />
          </div>
          {products.length ? (
            <div style={{ padding: 6 }}>
              {products.map((product) => {
                const meta = PRODUCT_META[product];
                const style = PRODUCT_STYLES[product];
                const Icon = style.icon;
                const active = current === product;
                return (
                  <Link
                    key={product}
                    href={meta.href}
                    className={`product-option ${active ? "active" : ""}`}
                    onClick={() => setOpen(false)}
                    role="menuitem"
                  >
                    <span className="product-option-icon" style={{ background: style.soft, color: style.color }}>
                      <Icon size={17} />
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <span className="product-option-title" style={{ display: "block" }}>
                        {meta.label}
                      </span>
                      <span className="product-option-desc" style={{ display: "block" }}>
                        {meta.description}
                      </span>
                    </span>
                    {active ? <Check size={15} className="product-option-check" /> : null}
                  </Link>
                );
              })}
            </div>
          ) : (
            <div style={{ padding: "16px 14px", fontSize: 12, color: "var(--muted)" }}>
              No workspaces are assigned to your account yet.
            </div>
          )}
          <div className="product-panel-foot">
            <ShieldCheck size={12} />
            Workspace access follows your role and product permissions.
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Notifications({ items }: { items: ShellNotification[] }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div className="dropdown" ref={ref}>
      <button
        type="button"
        className="icon-btn"
        aria-label={`Notifications${items.length ? ` (${items.length})` : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Bell size={17} />
        {items.length ? <span className="dot" /> : null}
      </button>
      {open ? (
        <div className="dropdown-panel notif-panel">
          <div className="panel-head">
            <div>
              <div className="panel-title">Notifications</div>
              <div className="panel-sub">Work that needs your attention</div>
            </div>
            <span className="badge badge-outline">{items.length}</span>
          </div>
          {items.length ? (
            <div className="panel-body">
              {items.map((item) => (
                <Link key={`${item.href}-${item.id}`} href={item.href} className="notif-item" onClick={() => setOpen(false)}>
                  <span className="notif-dot" style={{ background: TONE_COLOR[item.tone] ?? "#94a3b8" }} />
                  <span style={{ minWidth: 0 }}>
                    <span className="notif-title" style={{ display: "block" }}>
                      {item.title}
                    </span>
                    <span className="notif-sub" style={{ display: "block" }}>
                      {item.subtitle}
                    </span>
                    <span className="notif-time" style={{ display: "block" }}>
                      {relativeTime(item.when)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div style={{ padding: "24px 16px", textAlign: "center", color: "var(--muted)", fontSize: 12 }}>
              You&apos;re all caught up.
            </div>
          )}
          <div className="panel-foot">
            <Link href="/my-requests" className="panel-link" onClick={() => setOpen(false)}>
              <ClipboardList size={14} />
              View my requests
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function UserMenu({ user, demoMode }: { user: ShellUser; demoMode: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const initials = user.name
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join("");

  return (
    <div className="dropdown" ref={ref}>
      <button type="button" className="user-menu-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="avatar" style={{ background: user.avatar_color }}>
          {initials}
        </span>
        <span className="user-menu-meta">
          <span className="user-menu-name" style={{ display: "block" }}>
            {user.name}
          </span>
          <span className="user-menu-role" style={{ display: "block" }}>
            {user.roles.length > 1 ? `${user.roles.length} roles` : ROLE_META[user.role].label}
          </span>
        </span>
        <ChevronDown size={13} style={{ color: "var(--muted)" }} />
      </button>
      {open ? (
        <div className="dropdown-panel user-panel">
          <div className="user-panel-head">
            <span className="avatar avatar-lg" style={{ background: user.avatar_color }}>
              {initials}
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 650 }}>{user.name}</div>
              <div style={{ fontSize: 10.5, color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis" }}>
                {user.email}
              </div>
              <div className="member-chips" style={{ marginTop: 5 }}>
                {user.roles.map((role) => (
                  <span key={role} className={`badge badge-${ROLE_META[role].tone}`}>
                    {ROLE_META[role].label}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div style={{ padding: 6 }}>
            <Link href="/my-requests" className="panel-link" onClick={() => setOpen(false)}>
              <ClipboardList size={14} />
              My requests
            </Link>
            {demoMode ? (
              <Link href="/switch-account" className="panel-link" onClick={() => setOpen(false)}>
                <Users size={14} />
                Switch demo account
              </Link>
            ) : null}
            <Link href="/new" className="panel-link" onClick={() => setOpen(false)}>
              <Plus size={14} />
              New request
            </Link>
            {user.roles.includes("SYSTEM_ADMIN") ? (
              <Link href="/admin" className="panel-link" onClick={() => setOpen(false)}>
                <Settings size={14} />
                Admin console
              </Link>
            ) : null}
          </div>
          <div className="panel-foot">
            <form action={logoutAction}>
              <button type="submit" className="panel-link danger-link" style={{ width: "100%", border: 0, background: "transparent" }}>
                <LogOut size={14} />
                Sign out
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AppShell({
  user,
  products,
  counts,
  notifications,
  scope,
  districtName,
  demoMode,
  children,
}: {
  user: ShellUser;
  products: Product[];
  counts: Record<Product, number>;
  notifications: ShellNotification[];
  scope: { title: string; detail: string };
  districtName: string;
  demoMode: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const currentProduct = productFromPathname(pathname);
  const [mobileOpen, setMobileOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const productLinks = products.map((product) => ({
    product,
    meta: PRODUCT_META[product],
    style: PRODUCT_STYLES[product],
  }));

  const adminLinks = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
    { href: "/admin/getting-started", label: "Getting started", icon: Compass },
    { href: "/admin/users", label: "Users & permissions", icon: Users },
    { href: "/admin/teams", label: "Teams", icon: Layers },
    { href: "/admin/routing", label: "Routing rules", icon: Workflow },
    { href: "/admin/templates", label: "Ticket templates", icon: LayoutTemplate },
    { href: "/admin/buildings", label: "Buildings", icon: Building2 },
  ];

  return (
    <div className="app-shell" data-product={currentProduct ?? undefined}>
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <button type="button" className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <X size={16} />
        </button>
        <Link href="/tickets" className="sidebar-brand">
          <span className="brand-mark">
            <GraduationCap size={22} strokeWidth={2.2} />
          </span>
          <span>
            <span className="brand-name" style={{ display: "block" }}>
              CampusDesk
            </span>
            <span className="brand-sub" style={{ display: "block" }}>
              {districtName}
            </span>
          </span>
        </Link>

        <div className="side-scope">
          <div className="side-scope-label">
            <ShieldCheck size={12} />
            Your access
          </div>
          <div className="side-scope-value">{scope.title}</div>
          <div className="side-scope-detail">{scope.detail}</div>
        </div>

        <nav className="side-nav">
          <div className="side-section">
            <div className="side-label">Workspaces</div>
            {productLinks.map(({ product, meta, style }) => {
              const Icon = style.icon;
              const active = pathname === meta.href || pathname.startsWith(`${meta.href}/`);
              return (
                <Link key={product} href={meta.href} className={`side-link ${active ? "active" : ""}`} title={meta.label}>
                  <span className={`side-icon tone-${meta.tone}`}>
                    <Icon size={14} />
                  </span>
                  {NAV_LABEL[product]}
                  {counts[product] ? <span className="side-count">{counts[product]}</span> : null}
                </Link>
              );
            })}
            {!products.length ? (
              <div className="sidebar-note" style={{ padding: "8px 10px" }}>
                No product access configured. A system admin can assign workspaces to your account.
              </div>
            ) : null}
          </div>

          <div className="side-section">
            <div className="side-label">Requests</div>
            <Link href="/new" className={`side-link ${pathname === "/new" ? "active" : ""}`}>
              <span className="side-icon tone-green">
                <Plus size={14} />
              </span>
              New request
            </Link>
            <Link href="/my-requests" className={`side-link ${pathname === "/my-requests" ? "active" : ""}`}>
              <span className="side-icon">
                <ClipboardList size={14} />
              </span>
              My requests
            </Link>
          </div>

          {user.roles.includes("SYSTEM_ADMIN") ? (
            <div className="side-section">
              <div className="side-label">
                Administration
                <span style={{ color: "#c8e86a", fontSize: 9 }}>ADMIN</span>
              </div>
              {adminLinks.map((link) => {
                const Icon = link.icon;
                const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
                return (
                  <Link key={link.href} href={link.href} className={`side-link ${active ? "active" : ""}`}>
                    <span className="side-icon">
                      <Icon size={14} />
                    </span>
                    {link.label}
                  </Link>
                );
              })}
            </div>
          ) : null}
        </nav>

        <div className="sidebar-footer">
          <div className="side-user">
            <span className="avatar avatar-sm" style={{ background: user.avatar_color }}>
              {user.name
                .split(/\s+/)
                .map((n) => n[0])
                .slice(0, 2)
                .join("")}
            </span>
            <div className="side-user-meta">
              <div className="side-user-name">{user.name}</div>
              <div className="side-user-role">
                {user.title || ROLE_META[user.role].label}
                {user.building_name ? ` · ${user.building_name}` : ""}
              </div>
            </div>
            <form action={logoutAction}>
              <button type="submit" className="signout-btn" aria-label="Sign out" title="Sign out">
                <LogOut size={14} />
              </button>
            </form>
          </div>
          <div className="sidebar-note">CampusDesk · {demoMode ? "Demo environment" : "Self-hosted"}</div>
        </div>
      </aside>

      <div className={`mobile-overlay ${mobileOpen ? "show" : ""}`} onClick={() => setMobileOpen(false)} />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="mobile-menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu size={18} />
            </button>
            <form action="/search" method="get" className="topbar-search" role="search">
              <Search size={15} />
              <input ref={searchRef} name="q" placeholder="Search tickets, work orders, events…" aria-label="Search" />
              <kbd>/</kbd>
            </form>
            <Link href="/search" className="icon-btn mobile-search-btn" aria-label="Search">
              <Search size={17} />
            </Link>
          </div>
          <div className="topbar-right">
            <ThemeToggle />
            <Notifications items={notifications} />
            <ProductSwitcher products={products} />
            <span className="topbar-divider" />
            <UserMenu user={user} demoMode={demoMode} />
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
