import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function upstream(token: string) {
  const apiUrl = process.env.BAYSERVIS_API_URL;
  if (!apiUrl) return null;
  return fetch(`${apiUrl.replace(/\/$/, "")}/v1/public/approvals/${encodeURIComponent(token)}`, { cache: "no-store", headers: { Accept: "application/json" } });
}

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  let response: Response | null;
  try { response = await upstream(token); } catch { response = null; }
  if (!response) return NextResponse.json({ error: { message: "Onay servisine ulaşılamadı.", code: "api_unavailable" } }, { status: 503 });
  return new NextResponse(response.body, { status: response.status, headers: { "content-type": response.headers.get("content-type") ?? "application/json", "cache-control": "no-store, private", "referrer-policy": "no-referrer" } });
}
