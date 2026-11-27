import Link from "next/link";
import { ArrowLeft, Building2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { BuildingForm } from "@/components/admin/building-form";

export const metadata = { title: "Add Building · CampusDesk" };

export default async function NewBuildingPage() {
  await requireUser();
  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/admin/buildings">Buildings</Link>
        <span>/</span>
        <span>New building</span>
      </div>
      <PageHeader
        kicker="District structure"
        icon={<Building2 size={13} />}
        title="Add a building"
        description="Create a campus or administrative site. It will immediately be available for assignments and request scoping."
        actions={<Link href="/admin/buildings" className="btn btn-secondary"><ArrowLeft size={15} /> Back to buildings</Link>}
      />
      <BuildingForm mode="create" />
    </div>
  );
}
