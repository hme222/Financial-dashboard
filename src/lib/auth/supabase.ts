import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isOwner } from "./gate";

/** The two values Supabase Auth needs. Both are public by design; the database password is not one of them. */
export function authConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export async function authClient() {
  const cfg = authConfig();
  if (!cfg) return null;
  const store = await cookies();
  return createServerClient(cfg.url, cfg.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const c of list) store.set(c.name, c.value, c.options);
        } catch {
          // Server components cannot set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** The signed-in owner's email, or null. Asks the auth server; a cookie alone is not trusted. */
export async function ownerEmail(): Promise<string | null> {
  // The session depends on the request and the clock, so this is never prerendered.
  await connection();
  const client = await authClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  const email = data.user?.email ?? null;
  return isOwner(email, process.env.OWNER_EMAIL) ? email : null;
}

/** Second check behind the proxy: every page that shows data calls this first. */
export async function requireOwner(): Promise<string> {
  const email = await ownerEmail();
  if (!email) redirect("/login");
  return email;
}
