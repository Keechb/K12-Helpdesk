import { requireUser } from "@/lib/auth";
import { canApproveEvents, getBuildingsForUser, getUserProducts, scopeDescription } from "@/lib/permissions";
import { getConfiguredDistrictName, getEventStats, getNotifications, getTicketStats } from "@/lib/queries";
import { AppShell } from "@/components/shell/app-shell";
import { isDemoMode } from "@/lib/env";
import type { Product } from "@/lib/types";
import { isWorkRole } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const products = getUserProducts(user);
  const buildings = getBuildingsForUser(user);

  const counts: Record<Product, number> = { TICKET: 0, WORK_ORDER: 0, EVENT: 0 };
  if (products.includes("TICKET")) counts.TICKET = getTicketStats(user, "TICKET").total;
  if (products.includes("WORK_ORDER")) counts.WORK_ORDER = getTicketStats(user, "WORK_ORDER").total;
  if (products.includes("EVENT")) {
    const stats = getEventStats(user);
    counts.EVENT = canApproveEvents(user) ? stats.requested : stats.upcoming;
  }

  const notifications = getNotifications(user).map((n) => ({
    id: n.id,
    title: n.title,
    subtitle: n.subtitle,
    href: n.href,
    tone: n.tone,
    when: n.when,
  }));

  const scope = scopeDescription(user);
  const scopeDetail =
    user.roles.some((role) => isWorkRole(role))
      ? `${buildings.length} ${buildings.length === 1 ? "building" : "buildings"} · ${products.length} ${products.length === 1 ? "product" : "products"}`
      : user.building_name && user.roles.some((role) => ["BUILDING_ADMIN", "STAFF", "STUDENT"].includes(role))
        ? `${user.building_name} · ${products.length} ${products.length === 1 ? "product" : "products"}`
        : scope.detail;

  return (
    <AppShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        roles: user.roles,
        title: user.title,
        avatar_color: user.avatar_color,
        building_name: user.building_name ?? null,
      }}
      products={products}
      counts={counts}
      notifications={notifications}
      scope={{ title: scope.title, detail: scopeDetail }}
      districtName={getConfiguredDistrictName()}
      demoMode={isDemoMode()}
    >
      {children}
    </AppShell>
  );
}
