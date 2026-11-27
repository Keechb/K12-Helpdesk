import Link from "next/link";
import { ArrowUpRight, Users } from "lucide-react";
import type { TeamWithMembers } from "@/lib/queries";
import { teamProductsLabel } from "@/lib/types";
import { Avatar } from "@/components/ui";

export function TeamCard({ team }: { team: TeamWithMembers }) {
  return (
    <Link href={`/admin/teams/${team.id}`} className="team-card">
      <div className="team-card-head">
        <span className="team-mark" style={{ background: team.color }}>
          {team.name.charAt(0)}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="team-name">{team.name}</div>
          <div className="team-desc">{team.description || "No description yet."}</div>
        </div>
        <ArrowUpRight size={15} style={{ color: "var(--muted-light)", flex: "none" }} />
      </div>

      <div className="team-stats">
        <span className="team-stat"><strong>{team.members.length}</strong> members</span>
        <span className="team-stat"><strong>{team.open_items}</strong> open</span>
        <span className="tiny muted">{team.location_note || "District team"}</span>
      </div>

      <div className="team-footer">
        <span className="badge badge-outline" style={{ fontSize: 9.5 }}>
          {teamProductsLabel(team.product)}
        </span>
        <span className="avatar-stack">
          {team.members.slice(0, 4).map((member) => (
            <Avatar key={member.id} name={member.name} color={member.avatar_color} size="xs" />
          ))}
          {team.members.length > 4 ? (
            <span className="avatar avatar-xs avatar-more">+{team.members.length - 4}</span>
          ) : null}
          {!team.members.length ? (
            <span className="tiny muted" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Users size={11} /> No members
            </span>
          ) : null}
        </span>
      </div>
    </Link>
  );
}
