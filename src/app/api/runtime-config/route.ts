import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const shopId = process.env.BAYSERVIS_SHOP_ID ?? process.env.NEXT_PUBLIC_BAYSERVIS_SHOP_ID ?? null;
  return NextResponse.json({
    configured: Boolean(process.env.BAYSERVIS_API_URL && shopId),
    shopId,
    authConfigured: Boolean(process.env.BAYSERVIS_OIDC_ISSUER && process.env.BAYSERVIS_OIDC_CLIENT_ID && process.env.BAYSERVIS_OIDC_REDIRECT_URI),
    environment: process.env.NODE_ENV === "production" ? "production" : "development",
  }, { headers: { "Cache-Control": "no-store" } });
}
