import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--bg)" }}>
      <div className="card" style={{ maxWidth: 480, padding: 36, textAlign: "center" }}>
        <div className="empty-icon" style={{ margin: "0 auto 14px" }}><Compass size={22} /></div>
        <div className="page-kicker" style={{ justifyContent: "center" }}>404 · Not found</div>
        <h1 className="page-title" style={{ fontSize: 32 }}>This page moved or is outside your scope.</h1>
        <p className="page-sub" style={{ margin: "10px auto 20px" }}>
          The request may have been reassigned, or your role may not have access to this workspace. Head
          back to your ticket queue to keep working.
        </p>
        <Link href="/tickets" className="btn btn-primary"><Home size={15} /> Back to my workspace</Link>
      </div>
    </div>
  );
}
