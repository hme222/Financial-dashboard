import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { gate, isOwner } from "@/lib/auth/gate";

/** The login gate. Runs before every page; see src/lib/auth/gate.ts for the rule. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  let signedIn = false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const client = createServerClient(url, key, {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (list) => {
            for (const c of list) request.cookies.set(c.name, c.value);
            response = NextResponse.next({ request });
            for (const c of list) response.cookies.set(c.name, c.value, c.options);
          },
        },
      });
      const { data } = await client.auth.getUser();
      signedIn = isOwner(data.user?.email, process.env.OWNER_EMAIL);
    } catch {
      signedIn = false; // an auth server that cannot be reached is treated as signed out
    }
  }
  const decision = gate(request.nextUrl.pathname, signedIn);
  if (decision.action === "allow") return response;
  const to = request.nextUrl.clone();
  to.pathname = decision.to;
  to.search = "";
  const redirectResponse = NextResponse.redirect(to);
  for (const c of response.cookies.getAll()) redirectResponse.cookies.set(c);
  return redirectResponse;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"] };
