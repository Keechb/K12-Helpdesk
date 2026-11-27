"use server";

import { redirect } from "next/navigation";
import { authenticate, clearSession, setSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isDemoMode } from "@/lib/env";

export async function loginAction(_prev: { error?: string }, formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password to continue." };
  const result = await authenticate(email, password);
  if ("error" in result) return { error: result.error };
  await setSession(result.user.id);
  redirect("/tickets");
}

export async function switchDemoAccountAction(formData: FormData) {
  if (!isDemoMode()) redirect("/login");
  const userId = String(formData.get("userId") ?? "");
  const user = getDb().prepare("SELECT id FROM users WHERE id = ? AND active = 1").get(userId) as { id: string } | undefined;
  if (!user) redirect("/switch-account");
  await setSession(user.id);
  redirect("/tickets");
}

export async function logoutAction() {
  await clearSession();
  redirect("/login");
}
