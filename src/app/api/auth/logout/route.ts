import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/", request.url));
  response.cookies.delete("bayservis_access_token");
  response.cookies.delete("bayservis_refresh_token");
  return response;
}
