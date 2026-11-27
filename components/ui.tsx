import {
  CalendarDays,
  Ticket,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Product, Role, TicketStatus, Priority } from "@/lib/types";
import {
  EVENT_STATUS_META,
  PRIORITY_META,
  PRODUCT_META,
  ROLE_META,
  TICKET_STATUS_META,
  type EventStatus,
} from "@/lib/types";

export const PRODUCT_STYLES: Record<Product, { color: string; soft: string; icon: LucideIcon }> = {
  TICKET: { color: "#15803d", soft: "#e9f6ed", icon: Ticket },
  WORK_ORDER: { color: "#1d4ed8", soft: "#eaf0ff", icon: Wrench },
  EVENT: { color: "#c2410c", soft: "#fff0e4", icon: CalendarDays },
};

export function ProductGlyph({ product, size = 16 }: { product: Product; size?: number }) {
  const Icon = PRODUCT_STYLES[product].icon;
  return <Icon size={size} strokeWidth={2} />;
}

export function StatusBadge({ status }: { status: TicketStatus | string }) {
  const meta = TICKET_STATUS_META[status as TicketStatus];
  if (!meta) return <span className="badge badge-gray">{status}</span>;
  return (
    <span className={`badge badge-${meta.tone}`}>
      <span className="badge-dot" />
      {meta.label}
    </span>
  );
}

export function EventStatusBadge({ status }: { status: EventStatus | string }) {
  const meta = EVENT_STATUS_META[status as EventStatus];
  if (!meta) return <span className="badge badge-gray">{status}</span>;
  return (
    <span className={`badge badge-${meta.tone}`}>
      <span className="badge-dot" />
      {meta.label}
    </span>
  );
}

export function PriorityLabel({ priority }: { priority: Priority | string }) {
  const meta = PRIORITY_META[priority as Priority];
  if (!meta) return null;
  return (
    <span className={`priority priority-${priority.toLowerCase()}`}>
      <span className="priority-dot" />
      {meta.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  const meta = ROLE_META[role];
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  icon,
}: {
  kicker?: React.ReactNode;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        {kicker ? (
          <div className="page-kicker">
            {icon}
            {kicker}
          </div>
        ) : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="page-sub">{description}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  meta,
  icon,
  tone = "green",
  tint,
  color,
}: {
  label: string;
  value: React.ReactNode;
  meta?: React.ReactNode;
  icon: React.ReactNode;
  tone?: string;
  tint?: string;
  color?: string;
}) {
  return (
    <div
      className="stat-card"
      style={{ ["--stat-tint" as string]: tint ?? "rgba(13,107,84,0.07)", ["--stat-color" as string]: color ?? "#0d6b54" }}
    >
      <div className="stat-head">
        <span className="stat-label">{label}</span>
        <span className={`stat-icon tone-${tone}`}>{icon}</span>
      </div>
      <div className="stat-value">{value}</div>
      {meta ? <div className="stat-meta">{meta}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <div className="empty-title">{title}</div>
      <p className="empty-text">{text}</p>
      {action}
    </div>
  );
}

export function Avatar({
  name,
  color,
  size = "md",
}: {
  name: string;
  color: string;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  const cls = size === "md" ? "avatar" : `avatar avatar-${size}`;
  return (
    <span className={cls} style={{ background: color }} aria-hidden="true" title={name}>
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("")}
    </span>
  );
}

export function productLabel(product: "TICKET" | "WORK_ORDER") {
  return PRODUCT_META[product].singular;
}
