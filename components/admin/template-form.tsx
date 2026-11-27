"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, LayoutTemplate, Loader2, Plus } from "lucide-react";
import { createTicketTemplateAction } from "@/lib/actions/admin";
import { PRIORITIES, PRIORITY_META, TICKET_CATEGORIES } from "@/lib/types";

export function TemplateForm() {
  const [state, formAction, pending] = useActionState(createTicketTemplateAction, {} as {
    error?: string;
    success?: boolean;
  });
  const [product, setProduct] = useState<"TICKET" | "WORK_ORDER">("TICKET");
  const [categories, setCategories] = useState<readonly string[]>(TICKET_CATEGORIES.TICKET);

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <div className="card-title">New ticket template</div>
          <div className="card-sub">Pre-fill the request form with a common issue</div>
        </div>
        <LayoutTemplate size={15} style={{ color: "var(--muted)" }} />
      </div>
      <form action={formAction} className="card-pad stack" style={{ gap: 12 }}>
        {state?.error ? (
          <div className="notice notice-red">
            <AlertCircle size={15} className="notice-icon" />
            <span>{state.error}</span>
          </div>
        ) : null}
        {state?.success ? (
          <div className="notice notice-green">
            <CheckCircle2 size={15} className="notice-icon" />
            <span>Template created. It is available on new request forms now.</span>
          </div>
        ) : null}

        <div className="form-grid">
          <div className="field full">
            <label className="field-label" htmlFor="templateName">Template name <span className="req">*</span></label>
            <input
              id="templateName"
              name="name"
              className="input"
              placeholder="e.g. Student Chromebook not charging"
              maxLength={120}
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="templateProduct">Workspace <span className="req">*</span></label>
            <select
              id="templateProduct"
              name="product"
              className="select"
              value={product}
              onChange={(event) => {
                const next = event.target.value as "TICKET" | "WORK_ORDER";
                setProduct(next);
                setCategories(TICKET_CATEGORIES[next]);
              }}
            >
              <option value="TICKET">Technology ticket</option>
              <option value="WORK_ORDER">Maintenance work order</option>
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="templateCategory">Category <span className="req">*</span></label>
            <select id="templateCategory" name="category" className="select" required defaultValue="">
              <option value="">Select a category…</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="templatePriority">Default priority</label>
            <select id="templatePriority" name="priority" className="select" defaultValue="MEDIUM">
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>{PRIORITY_META[priority].label}</option>
              ))}
            </select>
          </div>
          <div className="field full">
            <label className="field-label" htmlFor="templateTitle">Default request title <span className="req">*</span></label>
            <input
              id="templateTitle"
              name="title"
              className="input"
              placeholder="e.g. Student Chromebook will not charge"
              maxLength={140}
              required
            />
            <span className="field-hint">Requesters can edit this before submitting.</span>
          </div>
          <div className="field full">
            <label className="field-label" htmlFor="templateDescription">Default description <span className="req">*</span></label>
            <textarea
              id="templateDescription"
              name="description"
              className="textarea"
              style={{ minHeight: 95 }}
              placeholder="Describe the information the team needs most for this issue."
              required
            />
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
            {pending ? "Saving…" : "Create template"}
          </button>
        </div>
      </form>
    </div>
  );
}
