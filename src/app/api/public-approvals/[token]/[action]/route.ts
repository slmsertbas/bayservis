import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const allowedActions = new Set(["decisions", "submit"]);

export async function PUT(request: NextRequest, context: { params: Promise<{ token: string; action: string }> }) {
  return forward(request, context, "PUT");
}

export async function POST(request: NextRequest, context: { params: Promise<{ token: string; action: string }> }) {
  return forward(request, context, "POST");
}

async function forward(request: NextRequest, context: { params: Promise<{ token: string; action: string }> }, method: "PUT" | "POST") {
  const { token, action } = await context.params;
  if (!allowedActions.has(action)) return NextResponse.json({ error: { message: "Geçersiz onay işlemi." } }, { status: 404 });
  const apiUrl = process.env.BAYSERVIS_API_URL;
  if (!apiUrl) return NextResponse.json({ error: { message: "Onay servisi yapılandırılmamış.", code: "api_unavailable" } }, { status: 503 });
  let response: Response;
  try {
    response = await fetch(`${apiUrl.replace(/\/$/, "")}/v1/public/approvals/${encodeURIComponent(token)}/${action}`, { method, headers: { Accept: "application/json", "Content-Type": request.headers.get("content-type") ?? "application/json" }, body: method === "PUT" ? await request.arrayBuffer() : undefined, cache: "no-store" });
  } catch {
    return NextResponse.json({ error: { message: "Onay servisine ulaşılamadı.", code: "api_unavailable" } }, { status: 503 });
  }
  return new NextResponse(response.body, { status: response.status, headers: { "content-type": response.headers.get("content-type") ?? "application/json", "cache-control": "no-store, private", "referrer-policy": "no-referrer" } });
}
