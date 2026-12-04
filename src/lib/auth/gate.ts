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

/**
 * Only the address in OWNER_EMAIL is the owner. The auth project is shared with
 * other apps whose users can sign in to it, so "has an account" is not enough.
 * With OWNER_EMAIL unset, nobody is the owner.
 */
export function isOwner(email: string | null | undefined, ownerEmail: string | undefined): boolean {
  const owner = ownerEmail?.trim().toLowerCase();
  if (!email || !owner) return false;
  return email.trim().toLowerCase() === owner;
}
