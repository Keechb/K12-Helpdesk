"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, FileUp, Loader2, TriangleAlert } from "lucide-react";
import { importLocationsAction } from "@/lib/actions/admin";

type ImportState = {
  error?: string;
  success?: boolean;
  imported?: number;
  updated?: number;
  skipped?: number;
  errors?: { row: number; message: string }[];
};

export function LocationImportForm() {
  const [state, formAction, pending] = useActionState(importLocationsAction, {} as ImportState);

  return (
    <form action={formAction} className="stack" style={{ gap: 13 }}>
      {state?.error ? (
        <div className="notice notice-red">
          <AlertCircle size={15} className="notice-icon" />
          <span>{state.error}</span>
        </div>
      ) : null}

      {state?.success ? (
        <div className="notice notice-green">
          <CheckCircle2 size={15} className="notice-icon" />
          <span>
            Import complete. <strong>{state.imported ?? 0}</strong> added,{" "}
            <strong>{state.updated ?? 0}</strong> updated
            {state.skipped ? (
              <>
                {" "}· <strong>{state.skipped}</strong> skipped
              </>
            ) : null}.
          </span>
        </div>
      ) : null}

      <label className="file-drop" htmlFor="location-file">
        <span className="file-drop-icon"><FileUp size={21} /></span>
        <span>
          <span className="file-drop-title">Choose a locations CSV</span>
          <span className="file-drop-sub">Room #, Alternate Location Name, Building, Floor · max 2 MB</span>
        </span>
        <input id="location-file" name="file" type="file" accept=".csv,text/csv" required />
      </label>

      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? <Loader2 size={15} className="spin" /> : <FileUp size={15} />}
          {pending ? "Importing…" : "Import locations"}
        </button>
      </div>

      {state?.errors?.length ? (
        <div className="card" style={{ boxShadow: "none" }}>
          <div className="card-head">
            <div>
              <div className="card-title">Rows that need attention</div>
              <div className="card-sub">
                {state.errors.length > 100 ? "Showing the first 100 errors." : `${state.errors.length} row errors`}
              </div>
            </div>
            <TriangleAlert size={15} style={{ color: "var(--amber)" }} />
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>CSV row</th><th>Issue</th></tr>
              </thead>
              <tbody>
                {state.errors.slice(0, 100).map((error) => (
                  <tr key={`${error.row}-${error.message}`}>
                    <td><span className="mono tiny">Row {error.row}</span></td>
                    <td><span className="small">{error.message}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </form>
  );
}
