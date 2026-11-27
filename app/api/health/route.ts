import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    getDb().prepare("SELECT 1").get();
    return NextResponse.json({
      status: "ok",
      app: "campusdesk",
      time: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[campusdesk] Health check failed:", error);
    return NextResponse.json(
      { status: "error", app: "campusdesk" },
      { status: 503 }
    );
  }
}
