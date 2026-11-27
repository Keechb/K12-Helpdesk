import Link from "next/link";
import { ArrowLeft, Download, FileUp, MapPin } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getBuildings } from "@/lib/queries";
import { PageHeader } from "@/components/ui";
import { LocationImportForm } from "@/components/admin/location-import-form";

export const metadata = { title: "Import Building Locations · CampusDesk" };

export default async function ImportLocationsPage() {
  await requireUser();
  const buildings = getBuildings();

  return (
    <div>
      <div className="breadcrumbs">
        <Link href="/admin/buildings">Buildings</Link>
        <span>/</span>
        <span>Import locations</span>
      </div>
      <PageHeader
        kicker="Building management"
        icon={<MapPin size={13} />}
        title="Import building locations"
        description="Add room numbers, alternate names, and floors for one or more buildings from a CSV file."
        actions={
          <>
            <a href="/locations-template.csv" download className="btn btn-secondary">
              <Download size={15} /> Download template
            </a>
            <Link href="/admin/buildings" className="btn btn-secondary">
              <ArrowLeft size={15} /> Back to buildings
            </Link>
          </>
        }
      />

      <div className="overview-grid" style={{ marginTop: 0 }}>
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Upload CSV</div>
              <div className="card-sub">Existing room numbers for a building are updated instead of duplicated.</div>
            </div>
            <FileUp size={15} style={{ color: "var(--muted)" }} />
          </div>
          <div className="card-pad">
            <LocationImportForm />
          </div>
        </div>

        <div className="stack">
          <div className="aside-card accent">
            <div className="section-head">
              <div className="section-title">CSV format</div>
              <FileUp size={15} style={{ color: "var(--brand)" }} />
            </div>
            <div className="csv-sample mono">
              Room #,Alternate Location Name,Building,Floor
              <br />
              101,Main Office,Ballard Elementary,1
              <br />
              205,Library,Ballard Elementary,2
            </div>
            <div className="detail-list" style={{ marginTop: 9 }}>
              <div className="detail-row">
                <span className="detail-label">Room #</span>
                <span className="detail-value left">Required</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Alternate name</span>
                <span className="detail-value left">Optional</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Building</span>
                <span className="detail-value left">Required · exact name</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Floor</span>
                <span className="detail-value left">Required</span>
              </div>
            </div>
          </div>

          <div className="aside-card">
            <div className="section-head">
              <div className="section-title">Exact building names</div>
              <MapPin size={15} style={{ color: "var(--muted)" }} />
            </div>
            <div className="building-name-list">
              {buildings.map((building) => (
                <span key={building.id} className="condition-pill">{building.name}</span>
              ))}
            </div>
            <p className="tiny muted" style={{ marginTop: 9, lineHeight: 1.5 }}>
              Building names must match exactly, including capitalization. Unknown names are reported as row errors.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
