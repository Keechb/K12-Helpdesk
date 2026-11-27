import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isDemoMode } from "@/lib/env";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) redirect("/tickets");
  if (!isDemoMode()) {
    const total = getDb().prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
    if (total.count === 0) redirect("/setup");
  }
  redirect("/login");
}
