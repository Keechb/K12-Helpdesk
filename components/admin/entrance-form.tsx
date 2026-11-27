"use client";

import { useActionState } from "react";
import { AlertCircle, DoorOpen, Plus } from "lucide-react";
import { addEntranceAction } from "@/lib/actions/admin";

export function EntranceForm({ buildingId }: { buildingId: string }) {
  const [state, formAction, pending] = useActionState(addEntranceAction, {} as { error?: string });

  return (
    <form action={formAction} className="entrance-form">
      <input type="hidden" name="buildingId" value={buildingId} />
      {state?.error ? (
        <div className="notice notice-red" style={{ gridColumn: "1 / -1", fontSize: 11 }}>
          <AlertCircle size={14} className="notice-icon" />
          <span>{state.error}</span>
        </div>
      ) : null}
      <div className="field">
        <label className="field-label" htmlFor="entrance-name">Entrance name</label>
        <div style={{ position: "relative" }}>
          <DoorOpen size={13} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
          <input id="entrance-name" name="name" className="input" style={{ paddingLeft: 32 }} placeholder="e.g. Main Entrance" required />
        </div>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="entrance-description">Description</label>
        <input id="entrance-description" name="description" className="input" placeholder="Optional note" />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="entrance-order">Display order</label>
        <input id="entrance-order" name="sortOrder" type="number" className="input" defaultValue={50} min="0" />
      </div>
      <button type="submit" className="btn btn-primary entrance-submit" disabled={pending}>
        <Plus size={14} /> {pending ? "Adding…" : "Add entrance"}
      </button>
    </form>
  );
}
