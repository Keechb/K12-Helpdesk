export const ROLES = [
  "SYSTEM_ADMIN",
  "DISTRICT_ADMIN",
  "BUILDING_ADMIN",
  "IT_ADMIN",
  "IT_TECHNICIAN",
  "MAINTENANCE_TECHNICIAN",
  "CUSTODIAN",
  "MECHANIC",
  "GROUNDSKEEPER",
  "STAFF",
  "STUDENT",
] as const;

export type Role = (typeof ROLES)[number];

export const IT_ROLES = ["IT_ADMIN", "IT_TECHNICIAN"] as const;
export const MAINTENANCE_ROLES = [
  "MAINTENANCE_TECHNICIAN",
  "CUSTODIAN",
  "MECHANIC",
  "GROUNDSKEEPER",
] as const;
export const WORK_ROLES = [...IT_ROLES, ...MAINTENANCE_ROLES] as const;

export function isWorkRole(role: string): role is (typeof WORK_ROLES)[number] {
  return (WORK_ROLES as readonly string[]).includes(role);
}

export function isITRole(role: string): role is (typeof IT_ROLES)[number] {
  return (IT_ROLES as readonly string[]).includes(role);
}

export function isMaintenanceRole(role: string): role is (typeof MAINTENANCE_ROLES)[number] {
  return (MAINTENANCE_ROLES as readonly string[]).includes(role);
}

export const ROLE_RANK: Record<Role, number> = {
  SYSTEM_ADMIN: 100,
  DISTRICT_ADMIN: 90,
  BUILDING_ADMIN: 80,
  IT_ADMIN: 70,
  IT_TECHNICIAN: 60,
  MAINTENANCE_TECHNICIAN: 50,
  MECHANIC: 40,
  GROUNDSKEEPER: 30,
  CUSTODIAN: 20,
  STAFF: 10,
  STUDENT: 0,
};

export function highestRoleRank(roles: Role[]): number {
  return roles.reduce((highest, role) => Math.max(highest, ROLE_RANK[role] ?? 0), 0);
}

export const ROLE_META: Record<
  Role,
  { label: string; short: string; description: string; tone: string }
> = {
  SYSTEM_ADMIN: {
    label: "System Admin",
    short: "System",
    description: "Admin access to every feature, product, and district setting.",
    tone: "violet",
  },
  DISTRICT_ADMIN: {
    label: "District Admin",
    short: "District",
    description: "District-wide visibility and request creation.",
    tone: "blue",
  },
  BUILDING_ADMIN: {
    label: "Building Admin",
    short: "Building",
    description: "Full visibility and requests for an assigned building.",
    tone: "teal",
  },
  IT_ADMIN: {
    label: "IT Admin",
    short: "IT Admin",
    description: "District-wide technology oversight, assignment, and resolution.",
    tone: "blue",
  },
  IT_TECHNICIAN: {
    label: "IT Technician",
    short: "IT Tech",
    description: "Works technology tickets for assigned buildings and products.",
    tone: "cyan",
  },
  MAINTENANCE_TECHNICIAN: {
    label: "Maintenance Technician",
    short: "Maint Tech",
    description: "General maintenance and repair work orders for assigned buildings.",
    tone: "amber",
  },
  CUSTODIAN: {
    label: "Custodian",
    short: "Custodian",
    description: "Custodial work orders for assigned buildings.",
    tone: "green",
  },
  MECHANIC: {
    label: "Mechanic",
    short: "Mechanic",
    description: "Mechanical, HVAC, plumbing, and electrical work orders.",
    tone: "orange",
  },
  GROUNDSKEEPER: {
    label: "Groundskeeper",
    short: "Grounds",
    description: "Grounds, fields, and exterior work orders.",
    tone: "lime",
  },
  STAFF: {
    label: "Staff",
    short: "Staff",
    description: "Submits requests for their building and tracks their own history.",
    tone: "green",
  },
  STUDENT: {
    label: "Student",
    short: "Student",
    description: "Submits technology tickets for their assigned devices.",
    tone: "pink",
  },
};

export const PRODUCTS = ["TICKET", "WORK_ORDER", "EVENT"] as const;
export type Product = (typeof PRODUCTS)[number];

export const PRODUCT_META: Record<
  Product,
  {
    label: string;
    singular: string;
    href: string;
    icon: "ticket" | "wrench" | "calendar";
    description: string;
    tone: string;
    prefix: string;
  }
> = {
  TICKET: {
    label: "Technology Tickets",
    singular: "Ticket",
    href: "/tickets",
    icon: "ticket",
    description: "Devices, software, network, accounts, and classroom technology.",
    tone: "green",
    prefix: "TKT",
  },
  WORK_ORDER: {
    label: "Maintenance Work Orders",
    singular: "Work order",
    href: "/work-orders",
    icon: "wrench",
    description: "Facilities, HVAC, plumbing, grounds, and building repairs.",
    tone: "blue",
    prefix: "WO",
  },
  EVENT: {
    label: "Events",
    singular: "Event",
    href: "/events",
    icon: "calendar",
    description: "Space requests, event approvals, and campus scheduling.",
    tone: "orange",
    prefix: "EVT",
  },
};

export const OPEN_STATUSES = ["OPEN", "IN_PROGRESS", "ON_HOLD"] as const;
export type TicketStatus = "OPEN" | "IN_PROGRESS" | "ON_HOLD" | "RESOLVED" | "CLOSED";

export const TICKET_STATUS_META: Record<
  TicketStatus,
  { label: string; tone: string; next?: TicketStatus }
> = {
  OPEN: { label: "Open", tone: "blue", next: "IN_PROGRESS" },
  IN_PROGRESS: { label: "In progress", tone: "amber", next: "RESOLVED" },
  ON_HOLD: { label: "On hold", tone: "gray", next: "IN_PROGRESS" },
  RESOLVED: { label: "Resolved", tone: "green", next: "CLOSED" },
  CLOSED: { label: "Closed", tone: "slate" },
};

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_META: Record<
  Priority,
  { label: string; tone: string; rank: number; sla: string }
> = {
  LOW: { label: "Low", tone: "gray", rank: 1, sla: "5 business days" },
  MEDIUM: { label: "Medium", tone: "blue", rank: 2, sla: "2 business days" },
  HIGH: { label: "High", tone: "amber", rank: 3, sla: "8 business hours" },
  URGENT: { label: "Urgent", tone: "red", rank: 4, sla: "2 hours" },
};

export type EventStatus = "REQUESTED" | "APPROVED" | "DENIED" | "COMPLETED" | "CANCELLED";

export const EVENT_STATUS_META: Record<EventStatus, { label: string; tone: string }> = {
  REQUESTED: { label: "Needs review", tone: "amber" },
  APPROVED: { label: "Approved", tone: "green" },
  DENIED: { label: "Declined", tone: "red" },
  COMPLETED: { label: "Completed", tone: "slate" },
  CANCELLED: { label: "Cancelled", tone: "gray" },
};

export const EVENT_TYPES = [
  "Family & Community",
  "Staff Development",
  "Board Meeting",
  "Athletics",
  "Assembly",
  "Fine Arts",
  "Field Trip",
  "Other",
] as const;

export const TICKET_CATEGORIES = {
  TICKET: [
    "Hardware",
    "Software",
    "Network",
    "Accounts & Access",
    "Classroom Technology",
    "Printing",
    "Student Device",
    "Phone & PA",
    "Security",
    "Other",
  ],
  WORK_ORDER: [
    "HVAC",
    "Plumbing",
    "Electrical",
    "Custodial",
    "Grounds",
    "Furniture",
    "Doors & Locks",
    "Safety",
    "Roofing",
    "Other",
  ],
} as const;

export const TEAM_PRODUCTS = ["TICKET", "WORK_ORDER", "EVENT", "BOTH"] as const;
export type TeamProduct = (typeof TEAM_PRODUCTS)[number];

export function teamProductsLabel(value: string): string {
  if (value === "BOTH") return "Tickets + Work orders";
  return PRODUCT_META[value as Product]?.label ?? value;
}

export function teamServesProduct(teamProduct: string, product: Product): boolean {
  if (teamProduct === "BOTH") return product === "TICKET" || product === "WORK_ORDER";
  return teamProduct === product;
}

export function isOpenStatus(status: string): boolean {
  return status === "OPEN" || status === "IN_PROGRESS" || status === "ON_HOLD";
}

export interface District {
  id: string;
  name: string;
}

export interface Building {
  id: string;
  name: string;
  code: string;
  type: string;
  address: string;
  phone: string;
  district_id: string;
  website_url: string | null;
}

export interface BuildingEntrance {
  id: string;
  building_id: string;
  name: string;
  description: string;
  sort_order: number;
  active: number;
}

export interface BuildingLocation {
  id: string;
  building_id: string;
  room_number: string;
  alternate_name: string | null;
  floor: string;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  title: string;
  building_id: string | null;
  district_id: string | null;
  phone: string;
  avatar_color: string;
  active: number;
  created_at: string;
  onboarding_completed_at: string | null;
}

export interface SafeUser extends Omit<User, "password_hash"> {
  roles: Role[];
  building_name?: string | null;
  products?: Product[];
  buildings?: string[];
}

export interface Team {
  id: string;
  name: string;
  description: string;
  product: string;
  color: string;
  location_note: string;
  created_at: string;
}

export interface Ticket {
  id: string;
  seq: number;
  number: string;
  product: "TICKET" | "WORK_ORDER";
  title: string;
  description: string;
  category: string;
  priority: Priority;
  status: TicketStatus;
  requester_id: string;
  building_id: string;
  location: string;
  device_name: string | null;
  device_tag: string | null;
  device_type: string | null;
  entrance_id: string | null;
  entrance_name: string | null;
  assigned_team_id: string | null;
  assigned_to_id: string | null;
  routing_rule_id: string | null;
  resolution: string | null;
  created_at: string;
  updated_at: string;
  due_at: string | null;
  closed_at: string | null;
}

export interface Event {
  id: string;
  seq: number;
  number: string;
  title: string;
  description: string;
  event_type: string;
  building_id: string;
  location: string;
  start_at: string;
  end_at: string;
  status: EventStatus;
  requester_id: string;
  expected_attendance: number;
  setup_notes: string;
  assigned_team_id: string | null;
  created_at: string;
  updated_at: string;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
}

export interface Comment {
  id: string;
  item_type: "TICKET" | "EVENT";
  item_id: string;
  author_id: string;
  body: string;
  is_internal: number;
  created_at: string;
}

export interface Activity {
  id: string;
  item_type: "TICKET" | "EVENT";
  item_id: string;
  actor_id: string | null;
  kind: string;
  message: string;
  created_at: string;
}

export interface RoutingRule {
  id: string;
  name: string;
  description: string;
  product: "TICKET" | "WORK_ORDER";
  sort_order: number;
  active: number;
  conditions: string;
  target_team_id: string;
  target_user_id: string | null;
  created_at: string;
}

export interface TicketTemplate {
  id: string;
  name: string;
  product: "TICKET" | "WORK_ORDER";
  category: string;
  priority: Priority;
  title: string;
  description: string;
  active: number;
  sort_order: number;
  created_at: string;
}

export interface RuleConditions {
  buildingId?: string;
  category?: string;
  priority?: Priority;
  keyword?: string;
}

export interface Device {
  id: string;
  user_id: string;
  name: string;
  asset_tag: string;
  device_type: string;
  building_id: string;
  status: string;
}

export interface TicketWithPeople extends Ticket {
  requester_name: string;
  requester_role: Role;
  requester_color: string;
  building_name: string;
  building_code: string;
  team_name: string | null;
  team_color: string | null;
  assignee_name: string | null;
  assignee_color: string | null;
  comment_count: number;
}

export interface EventWithPeople extends Event {
  requester_name: string;
  requester_role: Role;
  requester_color: string;
  building_name: string;
  building_code: string;
  team_name: string | null;
  team_color: string | null;
}

export const CATEGORY_TEAM_HINT: Record<string, string> = {
  Hardware: "Tech Support Team",
  Software: "Tech Support Team",
  Network: "Network Operations",
  "Accounts & Access": "Tech Support Team",
  "Classroom Technology": "Classroom Technology",
  Printing: "Tech Support Team",
  "Student Device": "Student Device Team",
  "Phone & PA": "Network Operations",
  Security: "Network Operations",
  HVAC: "HVAC Crew",
  Plumbing: "Plumbing Crew",
  Electrical: "Electrical Crew",
  Custodial: "Custodial Crew",
  Grounds: "Grounds Crew",
  Furniture: "Facilities General",
  "Doors & Locks": "Facilities General",
  Safety: "Facilities General",
  Roofing: "Facilities General",
};
