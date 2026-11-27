import Link from "next/link";
import { ArrowLeft, Download, FileUp, ShieldCheck, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getBuildings } from "@/lib/queries";
import { ROLE_META, ROLES } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { UserImportForm } from "@/components/admin/user-import-form";

export const metadata = { title: "Import Users · CampusDesk" };

export default async function ImportUsersPage() {
  await requireUser();
  const buildings = getBuildings();

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/admin/users">Users & permissions</Link>
        <span>/</span>
        <span>Import users</span>
      </div>
      <PageHeader
        kicker="People setup"
        icon={<UserPlus size={13} />}
        title="Import users"
        description="Add staff, students, technicians, and administrators from a CSV file. Imported users can sign in immediately with the temporary password you choose."
        actions={
          <>
            <a href="/users-template.csv" download className="btn btn-secondary">
              <Download size={15} /> Download template
            </a>
            <Link href="/admin/users" className="btn btn-secondary">
              <ArrowLeft size={15} /> Back to users
            </Link>
          </>
        }
      />

      <div className="overview-grid" style={{ marginTop: 0 }}>
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Upload CSV</div>
              <div className="card-sub">Rows with problems are skipped and reported below the form.</div>
            </div>
            <FileUp size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            <UserImportForm />
          </div>
        </div>

        <div className="stack">
          <div className="aside-card accent">
            <div className="section-head">
              <div className="section-title">CSV format</div>
              <FileUp size={15} style={{ color: "var(--brand)" }} />
            </div>
            <div className="csv-sample mono">
              Name,Email,Role,Building,Title,Password
              <br />
              Jordan Lee,jordan.lee@district.org,STAFF,District Office,Teacher,
              <br />
              Morgan Chen,morgan.chen@district.org,IT_TECHNICIAN,District Office,IT Technician,
            </div>
            <div className="detail-list" style={{ marginTop: 9 }}>
              <div className="detail-row">
                <span className="detail-label">Name</span>
                <span className="detail-value left">Required</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Email</span>
                <span className="detail-value left">Required · unique</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Role</span>
                <span className="detail-value left">Required</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Building</span>
                <span className="detail-value left">Required for staff, students & building admins</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Title</span>
                <span className="detail-value left">Optional</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Password</span>
                <span className="detail-value left">Optional · uses the temporary password when blank</span>
              </div>
            </div>
          </div>

          <div className="aside-card">
            <div className="section-head">
              <div className="section-title">Roles you can import</div>
              <ShieldCheck size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="building-name-list">
              {ROLES.map((role) => (
                <span key={role} className={`badge badge-${ROLE_META[role].tone}`}>{ROLE_META[role].label}</span>
              ))}
            </div>
            <p className="tiny muted" style={{ marginTop: 9, lineHeight: 1.5 }}>
              Use the role name or its code (for example, <span className="mono">STAFF</span> or Staff).
              Imported IT and maintenance users receive baseline product access; refine coverage after the import.
            </p>
          </div>

          <div className="aside-card">
            <div className="section-head">
              <div className="section-title">Exact building names</div>
              <span className="badge badge-outline">{buildings.length}</span>
            </div>
            <div className="building-name-list">
              {buildings.map((building) => (
                <span key={building.id} className="condition-pill">{building.name}</span>
              ))}
            </div>
            <p className="tiny muted" style={{ marginTop: 9, lineHeight: 1.5 }}>
              Building names must match exactly, including capitalization. The building code also works.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
