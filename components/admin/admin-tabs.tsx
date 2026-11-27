"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Compass, Layers, LayoutDashboard, LayoutTemplate, Users, Workflow } from "lucide-react";

const TABS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/getting-started", label: "Getting started", icon: Compass },
  { href: "/admin/users", label: "Users & permissions", icon: Users },
  { href: "/admin/teams", label: "Teams", icon: Layers },
  { href: "/admin/routing", label: "Routing rules", icon: Workflow },
  { href: "/admin/templates", label: "Ticket templates", icon: LayoutTemplate },
  { href: "/admin/buildings", label: "Buildings", icon: Building2 },
];

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <div className="admin-tabs">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
        return (
          <Link key={tab.href} href={tab.href} className={`admin-tab ${active ? "active" : ""}`}>
            <Icon size={13} style={{ display: "inline", marginRight: 5, verticalAlign: "-1px" }} />
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
