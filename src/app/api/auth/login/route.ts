import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function discovery(issuer: string) {
  const response = await fetch(`${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`, { cache: "no-store" });
  if (!response.ok) throw new Error("OIDC keşif belgesi okunamadı.");
  return response.json() as Promise<{ authorization_endpoint: string }>;
}

export async function GET(request: Request) {
  const issuer = process.env.BAYSERVIS_OIDC_ISSUER;
  const clientId = process.env.BAYSERVIS_OIDC_CLIENT_ID;
  const redirectUri = process.env.BAYSERVIS_OIDC_REDIRECT_URI;
  if (!issuer || !clientId || !redirectUri) return NextResponse.redirect(new URL("/login?error=not_configured", request.url));

  try {
    const { authorization_endpoint: authorizationEndpoint } = await discovery(issuer);
    const state = randomBytes(24).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const url = new URL(authorizationEndpoint);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("scope", process.env.BAYSERVIS_OIDC_SCOPES ?? "openid profile email");
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", challenge);
    url.searchParams.set("code_challenge_method", "S256");
    if (process.env.BAYSERVIS_OIDC_AUDIENCE) url.searchParams.set("audience", process.env.BAYSERVIS_OIDC_AUDIENCE);
    const response = NextResponse.redirect(url);
    const secure = process.env.NODE_ENV === "production";
    response.cookies.set("bayservis_oidc_state", state, { httpOnly: true, sameSite: "lax", secure, maxAge: 600, path: "/" });
    response.cookies.set("bayservis_oidc_verifier", verifier, { httpOnly: true, sameSite: "lax", secure, maxAge: 600, path: "/" });
    return response;
  } catch {
    return NextResponse.redirect(new URL("/login?error=provider_unavailable", request.url));
  }
}
