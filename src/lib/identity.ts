import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";

export const ANON_COOKIE_NAME = "shudhai_anon";

/** 32 random bytes encoded as base64url (unpadded) is always 43 chars. */
const TOKEN_FORMAT_REGEX = /^[A-Za-z0-9_-]{43}$/;
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export interface AnonymousIdentity {
  /** SHA-256 hex digest of the raw token (safe to store/query in Postgres). */
  hash: string;
  /** Raw opaque token to persist in the httpOnly cookie if newly issued. */
  tokenToSet: string | null;
}

export function generateAnonToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isValidAnonToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_FORMAT_REGEX.test(value);
}

/**
 * Computes the SHA-256 hex digest of the anonymous token.
 * Only this digest is stored in the database; the raw token stays in the cookie.
 */
export function hashAnonToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Reads the viewer's anonymous token hash in a Server Component without
 * creating a new cookie. Returns null on first visit before the proxy cookie
 * has been stored by the browser.
 */
export async function getOptionalViewerHashFromCookies(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(ANON_COOKIE_NAME)?.value;
  if (!isValidAnonToken(token)) return null;
  return hashAnonToken(token);
}

/** Reads the viewer's hash from a Route Handler request, or null if absent/invalid. */
export function getOptionalViewerHash(request: NextRequest): string | null {
  const token = request.cookies.get(ANON_COOKIE_NAME)?.value;
  if (!isValidAnonToken(token)) return null;
  return hashAnonToken(token);
}

/**
 * Reads the viewer's anonymous token from a Route Handler request, or
 * generates a new token if missing/invalid so the caller can set the cookie.
 */
export function getOrCreateIdentity(request: NextRequest): AnonymousIdentity {
  const existing = request.cookies.get(ANON_COOKIE_NAME)?.value;
  if (isValidAnonToken(existing)) {
    return { hash: hashAnonToken(existing), tokenToSet: null };
  }

  const freshToken = generateAnonToken();
  return { hash: hashAnonToken(freshToken), tokenToSet: freshToken };
}

export function attachAnonCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: ANON_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });
}
