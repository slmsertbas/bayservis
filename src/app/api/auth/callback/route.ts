import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function discovery(issuer: string) {
  const response = await fetch(`${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`, { cache: "no-store" });
  if (!response.ok) throw new Error("OIDC keşif belgesi okunamadı.");
  return response.json() as Promise<{ token_endpoint: string }>;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("bayservis_oidc_state")?.value;
  const verifier = cookieStore.get("bayservis_oidc_verifier")?.value;
  const failure = (reason: string) => NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
  if (!code || !state || !expectedState || state !== expectedState || !verifier) return failure("invalid_callback");
  const issuer = process.env.BAYSERVIS_OIDC_ISSUER;
  const clientId = process.env.BAYSERVIS_OIDC_CLIENT_ID;
  const redirectUri = process.env.BAYSERVIS_OIDC_REDIRECT_URI;
  if (!issuer || !clientId || !redirectUri) return failure("not_configured");

  try {
    const { token_endpoint: tokenEndpoint } = await discovery(issuer);
    const body = new URLSearchParams({ grant_type: "authorization_code", client_id: clientId, code, redirect_uri: redirectUri, code_verifier: verifier });
    if (process.env.BAYSERVIS_OIDC_CLIENT_SECRET) body.set("client_secret", process.env.BAYSERVIS_OIDC_CLIENT_SECRET);
    const tokenResponse = await fetch(tokenEndpoint, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body, cache: "no-store" });
    if (!tokenResponse.ok) return failure("token_exchange_failed");
    const tokens = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!tokens.access_token) return failure("missing_access_token");
    const response = NextResponse.redirect(new URL("/dashboard", request.url));
    const secure = process.env.NODE_ENV === "production";
    response.cookies.set("bayservis_access_token", tokens.access_token, { httpOnly: true, sameSite: "lax", secure, maxAge: Math.max((tokens.expires_in ?? 3600) - 30, 60), path: "/" });
    if (tokens.refresh_token) response.cookies.set("bayservis_refresh_token", tokens.refresh_token, { httpOnly: true, sameSite: "lax", secure, maxAge: 60 * 60 * 24 * 30, path: "/" });
    response.cookies.delete("bayservis_oidc_state");
    response.cookies.delete("bayservis_oidc_verifier");
    return response;
  } catch {
    return failure("provider_unavailable");
  }
}
