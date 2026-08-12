import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const safeMethods = new Set(["GET", "POST", "PATCH", "PUT", "DELETE"]);

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  if (!safeMethods.has(request.method)) return NextResponse.json({ error: { message: "HTTP metodu desteklenmiyor." } }, { status: 405 });
  const { path } = await context.params;
  if (path[0] !== "v1" || path[1] !== "shops" || !path[2]) return NextResponse.json({ error: { message: "Geçersiz API yolu." } }, { status: 404 });

  const configuredShopId = process.env.BAYSERVIS_SHOP_ID ?? process.env.NEXT_PUBLIC_BAYSERVIS_SHOP_ID;
  if (!configuredShopId || path[2] !== configuredShopId) return NextResponse.json({ error: { message: "Servis kapsamı geçersiz." } }, { status: 403 });
  const apiUrl = process.env.BAYSERVIS_API_URL;
  if (!apiUrl) return NextResponse.json({ error: { message: "API bağlantısı yapılandırılmamış." } }, { status: 503 });

  const target = new URL(path.join("/"), `${apiUrl.replace(/\/$/, "")}/`);
  target.search = request.nextUrl.search;
  const header = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) header.set("content-type", contentType);
  header.set("accept", "application/json");
  for (const name of ["idempotency-key", "x-request-id"]) {
    const value = request.headers.get(name);
    if (value) header.set(name, value);
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get("bayservis_access_token")?.value;
  if (accessToken) {
    header.set("authorization", `Bearer ${accessToken}`);
  } else if (process.env.NODE_ENV !== "production" && process.env.BAYSERVIS_DEV_SUBJECT) {
    header.set("x-bayservis-dev-sub", process.env.BAYSERVIS_DEV_SUBJECT);
    header.set("x-bayservis-dev-shop-id", configuredShopId);
  } else {
    return NextResponse.json({ error: { message: "Oturum açmanız gerekiyor.", code: "unauthorized" } }, { status: 401 });
  }

  const body = request.method === "GET" || request.method === "DELETE" ? undefined : await request.arrayBuffer();
  let response: Response;
  try {
    response = await fetch(target, { method: request.method, headers: header, body, cache: "no-store" });
  } catch {
    return NextResponse.json({ error: { message: "API sunucusuna ulaşılamadı.", code: "api_unavailable" } }, { status: 503 });
  }
  const responseHeaders = new Headers();
  responseHeaders.set("content-type", response.headers.get("content-type") ?? "application/json");
  responseHeaders.set("cache-control", "no-store");
  return new NextResponse(response.body, { status: response.status, headers: responseHeaders });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
