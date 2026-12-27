import { NextResponse, type NextRequest } from "next/server";

const ANON_COOKIE_NAME = "shudhai_anon";
const TOKEN_FORMAT_REGEX = /^[A-Za-z0-9_-]{43}$/;
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function createOpaqueToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/**
 * Ensures first-time visitors receive an anonymous httpOnly token cookie.
 * API routes also enforce cookie creation as a fallback for direct callers.
 */
export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const existing = request.cookies.get(ANON_COOKIE_NAME)?.value;

  if (!existing || !TOKEN_FORMAT_REGEX.test(existing)) {
    response.cookies.set({
      name: ANON_COOKIE_NAME,
      value: createOpaqueToken(),
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
    });
  }

  return response;
}

export const config = {
  // Run on HTML page routes; API routes handle cookie creation directly.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
