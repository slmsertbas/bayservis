import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const cookieStore = await cookies();
  const configured = Boolean(process.env.BAYSERVIS_API_URL && (process.env.BAYSERVIS_SHOP_ID ?? process.env.NEXT_PUBLIC_BAYSERVIS_SHOP_ID));
  const authenticated = Boolean(cookieStore.get("bayservis_access_token")?.value || (process.env.NODE_ENV !== "production" && process.env.BAYSERVIS_DEV_SUBJECT));
  return NextResponse.json({ authenticated, configured, authConfigured: Boolean(process.env.BAYSERVIS_OIDC_ISSUER && process.env.BAYSERVIS_OIDC_CLIENT_ID), shopId: process.env.BAYSERVIS_SHOP_ID ?? process.env.NEXT_PUBLIC_BAYSERVIS_SHOP_ID ?? null }, { headers: { "Cache-Control": "no-store" } });
}
