import { describe, expect, it } from "vitest";
import { gate, isOwner } from "./gate";

describe("login gate", () => {
  it("sends a signed-out visitor to sign in from every page", () => {
    for (const p of ["/", "/accounts", "/transactions/12", "/api/anything", "/loginx"]) expect(gate(p, false), p).toEqual({ action: "redirect", to: "/login" });
  });

  it("lets a signed-out visitor see only the sign-in page", () => {
    expect(gate("/login", false)).toEqual({ action: "allow" });
  });

  it("lets the owner in, and moves them off the sign-in page", () => {
    expect(gate("/", true)).toEqual({ action: "allow" });
    expect(gate("/accounts", true)).toEqual({ action: "allow" });
    expect(gate("/login", true)).toEqual({ action: "redirect", to: "/" });
  });

  it("treats only the address in OWNER_EMAIL as the owner", () => {
    expect(isOwner("Me@Example.com", "me@example.com ")).toBe(true);
    expect(isOwner("friend@else.com", "me@example.com")).toBe(false);
    expect(isOwner(undefined, "me@example.com")).toBe(false);
  });

  it("lets nobody in when OWNER_EMAIL is not set, because the auth project has other users", () => {
    expect(isOwner("anyone@example.com", undefined)).toBe(false);
    expect(isOwner("anyone@example.com", "  ")).toBe(false);
    expect(isOwner(null, undefined)).toBe(false);
  });
});
