"use server";

import { redirect } from "next/navigation";
import { authClient } from "@/lib/auth/supabase";

export type SignInState = { error: string | null };

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const client = await authClient();
  if (!client) return { error: "Sign-in is not set up yet. Add the two Supabase values to .env.local (see README)." };
  const { error } = await client.auth.signInWithPassword({ email, password });
  // One message for every failure, so the page never says which part was wrong.
  if (error) return { error: "That email and password did not work." };
  redirect("/");
}

export async function signOut(): Promise<void> {
  const client = await authClient();
  await client?.auth.signOut();
  redirect("/login");
}
