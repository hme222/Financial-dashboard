/**
 * The login gate's one decision, kept pure so it can be tested without a browser.
 * Single owner: every route needs a signed-in user except the sign-in page itself.
 * Fails closed: no session, or no way to check one, means "go to sign in".
 */
export type GateDecision = { action: "allow" } | { action: "redirect"; to: string };

const PUBLIC = ["/login"];

export function gate(pathname: string, signedIn: boolean): GateDecision {
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!signedIn) return isPublic ? { action: "allow" } : { action: "redirect", to: "/login" };
  return isPublic ? { action: "redirect", to: "/" } : { action: "allow" };
}

/** With OWNER_EMAIL set, only that address counts as the owner, whoever else has an account in the auth project. */
export function isOwner(email: string | null | undefined, ownerEmail: string | undefined): boolean {
  if (!email) return false;
  if (!ownerEmail) return true;
  return email.trim().toLowerCase() === ownerEmail.trim().toLowerCase();
}
