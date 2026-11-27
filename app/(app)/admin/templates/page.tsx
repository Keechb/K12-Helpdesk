import Link from "next/link";
import { LayoutTemplate, Power, Sparkles, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getTicketTemplates } from "@/lib/queries";
import { deleteTicketTemplateAction, toggleTicketTemplateAction } from "@/lib/actions/admin";
import { EmptyState, PageHeader } from "@/components/ui";
import { PRIORITY_META, PRODUCT_META } from "@/lib/types";
import { TemplateForm } from "@/components/admin/template-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";

export const metadata = { title: "Ticket Templates · CampusDesk" };

export default async function TemplatesPage() {
  await requireUser();
  const templates = getTicketTemplates(undefined, false);

  return (
    <div>
      <PageHeader
        kicker="Request setup"
        icon={<LayoutTemplate size={13} />}
        title="Ticket templates"
        description="Give requesters a head start. Templates pre-fill the title, description, category, and priority for the requests your district handles most often."
        actions={
          <Link href="/tickets/new" className="btn btn-secondary">
            Preview request form
          </Link>
        }
      />

      <div className="grid-2">
        <TemplateForm />

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Available templates</div>
                <div className="card-sub">{templates.length} total · shown on new request forms</div>
              </div>
              <span className="badge badge-outline">{templates.filter((template) => template.active).length} active</span>
            </div>
            {templates.length ? (
              <div className="template-list">
                {templates.map((template) => (
                  <div className={`template-row ${template.active ? "" : "inactive"}`} key={template.id}>
                    <div className="template-row-main">
                      <div className="template-row-head">
                        <span className={`badge badge-${PRODUCT_META[template.product].tone}`}>
                          {PRODUCT_META[template.product].singular}
                        </span>
                        <span className="template-name">{template.name}</span>
                        {!template.active ? <span className="badge badge-gray">Inactive</span> : null}
                      </div>
                      <div className="template-meta">
                        {template.category} · {PRIORITY_META[template.priority].label} priority
                      </div>
                      <div className="template-preview-title">{template.title}</div>
                      <p className="template-preview-desc">{template.description}</p>
                    </div>
                    <div className="template-row-actions">
                      <form action={toggleTicketTemplateAction}>
                        <input type="hidden" name="templateId" value={template.id} />
                        <input type="hidden" name="active" value={template.active ? "0" : "1"} />
                        <button type="submit" className="btn btn-secondary btn-sm">
                          <Power size={13} /> {template.active ? "Disable" : "Enable"}
                        </button>
                      </form>
                      <ConfirmSubmit
                        action={deleteTicketTemplateAction}
                        hiddenName="templateId"
                        hiddenValue={template.id}
                        confirmText={`Delete the “${template.name}” template?`}
                        className="btn btn-danger btn-sm"
                      >
                        <Trash2 size={13} /> Delete
                      </ConfirmSubmit>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<LayoutTemplate size={22} />}
                title="No templates yet"
                text="Create your first template and it will appear as a starting point on new request forms."
              />
            )}
          </div>

          <div className="aside-card accent">
            <div className="row" style={{ alignItems: "flex-start", gap: 9 }}>
              <Sparkles size={16} style={{ color: "var(--brand)", marginTop: 1 }} />
              <div>
                <div className="section-title">A good template removes a question</div>
                <p className="muted small" style={{ marginTop: 4, lineHeight: 1.55 }}>
                  Start with the issues your team sees every week. A strong default title and a short list of
                  details to include make requests easier to triage and resolve.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
