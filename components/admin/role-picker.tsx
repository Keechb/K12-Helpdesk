"use client";

import { CheckCircle2 } from "lucide-react";
import { ROLES, ROLE_META, type Role } from "@/lib/types";

export function RolePicker({
  selected,
  onChange,
  primaryRole,
}: {
  selected: Role[];
  onChange: (roles: Role[]) => void;
  primaryRole?: Role;
}) {
  const primary =
    primaryRole && selected.includes(primaryRole)
      ? primaryRole
      : ROLES.find((role) => selected.includes(role));

  return (
    <div className="role-picker">
      {ROLES.map((role) => {
        const checked = selected.includes(role);
        return (
          <label key={role} className={`role-choice ${checked ? "selected" : ""}`}>
            <input
              type="checkbox"
              name="roles"
              value={role}
              checked={checked}
              onChange={() =>
                onChange(checked ? selected.filter((value) => value !== role) : [...selected, role])
              }
            />
            <span className="role-choice-body">
              <span className="role-choice-title">
                {ROLE_META[role].label}
                {primary === role ? <span className="role-primary">Primary</span> : null}
              </span>
              <span className="role-choice-desc">{ROLE_META[role].description}</span>
            </span>
            {checked ? <CheckCircle2 size={14} className="role-choice-check" /> : null}
          </label>
        );
      })}
    </div>
  );
}
