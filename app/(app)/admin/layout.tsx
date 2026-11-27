import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { AdminTabs } from "@/components/admin/admin-tabs";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!user.roles.includes("SYSTEM_ADMIN")) redirect("/tickets");
  return (
    <div className="fade-in">
      <AdminTabs />
      {children}
    </div>
  );
}
