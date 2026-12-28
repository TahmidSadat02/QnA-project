import "server-only";

import { NextResponse } from "next/server";
import { attachAnonCookie } from "./identity";
import { SupabaseConfigError } from "./supabase/server";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie",
};

export function noStoreJson<T>(
  data: T,
  options?: {
    status?: number;
    tokenToSet?: string | null;
    headers?: Record<string, string>;
  }
): NextResponse<T> {
  const response = NextResponse.json(data, {
    status: options?.status ?? 200,
    headers: {
      ...NO_STORE_HEADERS,
      ...options?.headers,
    },
  });

  if (options?.tokenToSet) {
    attachAnonCookie(response, options.tokenToSet);
  }

  return response;
}

export async function parseJsonBody(
  request: Request
): Promise<
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; response: NextResponse<{ error: string }> }
> {
  try {
    const raw: unknown = await request.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        ok: false,
        response: noStoreJson(
          { error: "Request body must be a JSON object." },
          { status: 400 }
        ),
      };
    }
    return { ok: true, body: raw as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: noStoreJson({ error: "Invalid JSON body." }, { status: 400 }),
    };
  }
}

export function handleApiError(error: unknown): NextResponse<{ error: string }> {
  if (error instanceof SupabaseConfigError) {
    return noStoreJson(
      { error: "Database is not configured yet. Please set up .env.local." },
      { status: 503 }
    );
  }

  console.error("[Enigma QnA API error]", error);
  return noStoreJson(
    { error: "Something went wrong. Please try again." },
    { status: 500 }
  );
}
