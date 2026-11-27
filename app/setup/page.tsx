import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import { SetupWizard } from "@/components/onboarding/setup-wizard";

export const dynamic = "force-dynamic";

export const metadata = { title: "Welcome · CampusDesk" };

export default async function SetupPage() {
  const current = await getCurrentUser();
  if (current) redirect("/tickets");

  const db = getDb();
  const total = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (total.count > 0 || isDemoMode()) redirect("/login");

  return <SetupWizard />;
}
