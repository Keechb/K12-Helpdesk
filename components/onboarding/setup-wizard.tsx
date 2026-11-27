"use client";

import { useActionState, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  GraduationCap,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { completeSetupAction, type SetupState } from "@/lib/actions/setup";

const STEPS = [
  {
    label: "Administrator",
    detail: "Create the first system admin",
    title: "Welcome to CampusDesk",
    sub: "Let's create your administrator account. This person can configure the district, users, and every workspace.",
    icon: UserPlus,
  },
  {
    label: "District",
    detail: "Name your organization",
    title: "Set up your district",
    sub: "This name appears across CampusDesk, including the sign-in screen and sidebar.",
    icon: ShieldCheck,
  },
  {
    label: "First building",
    detail: "Add your primary campus",
    title: "Add your first building",
    sub: "Buildings define who sees what. You can add the rest of your campuses after setup.",
    icon: Building2,
  },
  {
    label: "Review",
    detail: "Confirm and launch",
    title: "Everything looks good",
    sub: "Review the details below. CampusDesk will create the district, building, and administrator together.",
    icon: CheckCircle2,
  },
] as const;

const BUILDING_TYPES = ["Elementary", "Middle School", "High School", "Administration", "Other"];

export function SetupWizard() {
  const [state, formAction, pending] = useActionState(completeSetupAction, {} as SetupState);
  const [step, setStep] = useState(0);
  const [clientError, setClientError] = useState("");
  const [form, setForm] = useState({
    adminName: "",
    email: "",
    password: "",
    confirmPassword: "",
    districtName: "",
    buildingName: "",
    buildingCode: "",
    buildingType: "Elementary",
    address: "",
    phone: "",
  });

  const current = STEPS[step];
  const StepIcon = current.icon;

  function setField(key: keyof typeof form, value: string) {
    setClientError("");
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function continueStep() {
    setClientError("");
    if (step === 0) {
      if (!form.adminName.trim()) return setClientError("Enter the administrator's full name.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
        return setClientError("Enter a valid administrator email address.");
      }
      if (form.password.length < 8) return setClientError("Use a password with at least 8 characters.");
      if (form.password !== form.confirmPassword) return setClientError("The passwords do not match.");
    }
    if (step === 1 && !form.districtName.trim()) return setClientError("Give your district a name.");
    if (step === 2) {
      if (!form.buildingName.trim()) return setClientError("Give your first building a name.");
      if (!form.buildingCode.trim()) return setClientError("Add a short code for your first building.");
    }
    setStep((value) => Math.min(STEPS.length - 1, value + 1));
  }

  return (
    <div className="setup-shell">
      <aside className="setup-aside">
        <div className="setup-brand">
          <span className="brand-mark">
            <GraduationCap size={22} strokeWidth={2.2} />
          </span>
          <span>
            <span className="brand-name" style={{ display: "block" }}>CampusDesk</span>
            <span className="brand-sub" style={{ display: "block" }}>First-run setup</span>
          </span>
        </div>

        <div className="setup-aside-copy">
          <span className="setup-eyebrow"><Sparkles size={13} /> Welcome</span>
          <h1>Your helpdesk,<br />ready in a few steps.</h1>
          <p>
            Start with the essentials: an administrator, your district name, and your first building.
            Then we&apos;ll guide you through the rest.
          </p>
        </div>

        <ol className="setup-step-list" aria-label="Setup progress">
          {STEPS.map((item, index) => {
            const Icon = item.icon;
            const complete = index < step;
            const active = index === step;
            return (
              <li key={item.label} className={`setup-step ${active ? "active" : ""} ${complete ? "complete" : ""}`}>
                <span className="setup-step-mark">
                  {complete ? <Check size={14} /> : <Icon size={14} />}
                </span>
                <span>
                  <span className="setup-step-label">{item.label}</span>
                  <span className="setup-step-detail">{item.detail}</span>
                </span>
              </li>
            );
          })}
        </ol>

        <div className="setup-aside-foot">
          <ShieldCheck size={13} />
          Your data stays on your own server.
        </div>
      </aside>

      <main className="setup-main">
        <div className="setup-card fade-in">
          <div className="setup-card-head">
            <span className="setup-step-count">Step {step + 1} of {STEPS.length}</span>
            <span className="setup-card-icon"><StepIcon size={18} /></span>
          </div>

          <h2 className="setup-title">{current.title}</h2>
          <p className="setup-sub">{current.sub}</p>

          <form
            action={formAction}
            className="setup-form"
            onSubmit={(event) => {
              if (step < STEPS.length - 1) {
                event.preventDefault();
                continueStep();
              }
            }}
          >
            {clientError ? <div className="notice notice-red">{clientError}</div> : null}
            {state?.error ? <div className="notice notice-red">{state.error}</div> : null}

            <div className="setup-step-panel" hidden={step !== 0}>
              <div className="form-grid">
                <div className="field full">
                  <label className="field-label" htmlFor="adminName">Full name <span className="req">*</span></label>
                  <input
                    id="adminName"
                    name="adminName"
                    className="input"
                    placeholder="e.g. Alex Morgan"
                    autoComplete="name"
                    value={form.adminName}
                    onChange={(event) => setField("adminName", event.target.value)}
                  />
                </div>
                <div className="field full">
                  <label className="field-label" htmlFor="setup-email">Administrator email <span className="req">*</span></label>
                  <input
                    id="setup-email"
                    name="email"
                    type="email"
                    className="input"
                    placeholder="you@district.org"
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) => setField("email", event.target.value)}
                  />
                  <span className="field-hint">You&apos;ll use this email to sign in from now on.</span>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="setup-password">Password <span className="req">*</span></label>
                  <input
                    id="setup-password"
                    name="password"
                    type="password"
                    className="input"
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(event) => setField("password", event.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="setup-confirm">Confirm password <span className="req">*</span></label>
                  <input
                    id="setup-confirm"
                    name="confirmPassword"
                    type="password"
                    className="input"
                    placeholder="Repeat your password"
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(event) => setField("confirmPassword", event.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="setup-step-panel" hidden={step !== 1}>
              <div className="field">
                <label className="field-label" htmlFor="districtName">District name <span className="req">*</span></label>
                <input
                  id="districtName"
                  name="districtName"
                  className="input"
                  placeholder="e.g. South Glens Falls Central School District"
                  value={form.districtName}
                  onChange={(event) => setField("districtName", event.target.value)}
                />
                <span className="field-hint">Use the name your staff and community will recognize.</span>
              </div>
              <div className="setup-note">
                <MapPin size={15} />
                <span>You&apos;ll add every school and campus as a building in the next step and from Admin → Buildings.</span>
              </div>
            </div>

            <div className="setup-step-panel" hidden={step !== 2}>
              <div className="form-grid">
                <div className="field">
                  <label className="field-label" htmlFor="buildingName">Building name <span className="req">*</span></label>
                  <input
                    id="buildingName"
                    name="buildingName"
                    className="input"
                    placeholder="e.g. Ballard Elementary"
                    value={form.buildingName}
                    onChange={(event) => setField("buildingName", event.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="buildingCode">Short code <span className="req">*</span></label>
                  <input
                    id="buildingCode"
                    name="buildingCode"
                    className="input"
                    placeholder="e.g. BES"
                    maxLength={12}
                    value={form.buildingCode}
                    onChange={(event) => setField("buildingCode", event.target.value.toUpperCase())}
                  />
                  <span className="field-hint">A short abbreviation used in request lists.</span>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="buildingType">Building type</label>
                  <select
                    id="buildingType"
                    name="buildingType"
                    className="select"
                    value={form.buildingType}
                    onChange={(event) => setField("buildingType", event.target.value)}
                  >
                    {BUILDING_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="buildingPhone">Phone</label>
                  <input
                    id="buildingPhone"
                    name="phone"
                    className="input"
                    placeholder="(518) 555-0100"
                    value={form.phone}
                    onChange={(event) => setField("phone", event.target.value)}
                  />
                </div>
                <div className="field full">
                  <label className="field-label" htmlFor="address">Address</label>
                  <input
                    id="address"
                    name="address"
                    className="input"
                    placeholder="Street, city, state"
                    value={form.address}
                    onChange={(event) => setField("address", event.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="setup-step-panel" hidden={step !== 3}>
              <div className="setup-review">
                <div className="setup-review-row">
                  <span>Administrator</span>
                  <strong>{form.adminName}</strong>
                  <button type="button" className="setup-review-edit" onClick={() => setStep(0)}>Edit</button>
                </div>
                <div className="setup-review-row">
                  <span>Email</span>
                  <strong>{form.email}</strong>
                  <button type="button" className="setup-review-edit" onClick={() => setStep(0)}>Edit</button>
                </div>
                <div className="setup-review-row">
                  <span>District</span>
                  <strong>{form.districtName}</strong>
                  <button type="button" className="setup-review-edit" onClick={() => setStep(1)}>Edit</button>
                </div>
                <div className="setup-review-row">
                  <span>First building</span>
                  <strong>{form.buildingName} · {form.buildingCode}</strong>
                  <button type="button" className="setup-review-edit" onClick={() => setStep(2)}>Edit</button>
                </div>
              </div>
              <div className="setup-note">
                <Sparkles size={15} />
                <span>After launch, you&apos;ll see a short setup guide for importing people and locations, creating teams, and more.</span>
              </div>
            </div>

            <div className="setup-actions">
              {step > 0 ? (
                <button type="button" className="btn btn-secondary" onClick={() => setStep((value) => value - 1)} disabled={pending}>
                  <ArrowLeft size={15} /> Back
                </button>
              ) : <span />}
              {step < STEPS.length - 1 ? (
                <button type="button" className="btn btn-primary btn-lg" onClick={continueStep}>
                  Continue <ArrowRight size={15} />
                </button>
              ) : (
                <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
                  {pending ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                  {pending ? "Setting up…" : "Create district & enter CampusDesk"}
                  {!pending ? <ArrowRight size={15} /> : null}
                </button>
              )}
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
