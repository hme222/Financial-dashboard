"use server";

import { redirect } from "next/navigation";
import { isOwner } from "@/lib/auth/gate";
import { authClient } from "@/lib/auth/supabase";

export type SignInState = { error: string | null };

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const client = await authClient();
  if (!client) return { error: "Sign-in is not set up yet. Add the two Supabase values to .env.local (see README)." };
  if (!process.env.OWNER_EMAIL?.trim()) return { error: "Sign-in is not set up yet. Add OWNER_EMAIL to .env.local (see README)." };
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  // One message for every failure, so the page never says which part was wrong.
  if (error) return { error: "That email and password did not work." };
  if (!isOwner(data.user?.email, process.env.OWNER_EMAIL)) {
    // A real account in the shared auth project, but not the owner of this dashboard.
    await client.auth.signOut();
    return { error: "That email and password did not work." };
  }
  redirect("/");
}

export async function signOut(): Promise<void> {
  const client = await authClient();
  await client?.auth.signOut();
  redirect("/login");
}
