import "server-only";

import { getSupabaseServerClient } from "./supabase/server";
import {
  ANSWERS_PER_HOUR_LIMIT,
  POLL_PER_HOUR_LIMIT,
  QUESTIONS_PER_HOUR_LIMIT,
} from "./types";

const ONE_HOUR_MS = 60 * 60 * 1000;
const pollWindows = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimitContext {
  /** SHA-256 hex hash of the anonymous cookie token. */
  tokenHash: string;
  /**
   * Reserved for optional future IP-hash rate limiting.
   * To add IP-hash limiting later:
   * 1. Extract the client IP from request headers (e.g., `x-forwarded-for`
   *    first entry on Vercel).
   * 2. Hash it with a server-only secret salt (`RATE_LIMIT_IP_SALT`) so raw
   *    IP addresses are never stored.
   * 3. Enforce an additional per-IP-hash quota (e.g., backed by a Postgres
   *    table or Upstash Redis) alongside the per-token check below.
   */
  ipHash?: string | null;
}

async function checkHourlyTableLimit(
  table: "questions" | "answers",
  hashColumn: "asker_hash" | "answerer_hash",
  ctx: RateLimitContext,
  limit: number
): Promise<RateLimitResult> {
  const supabase = getSupabaseServerClient();
  const windowStartIso = new Date(Date.now() - ONE_HOUR_MS).toISOString();

  // NOTE: Intentionally counts hidden rows too so reported/hidden spam cannot
  // bypass the hourly quota.
  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq(hashColumn, ctx.tokenHash)
    .gte("created_at", windowStartIso);

  if (error) {
    throw error;
  }

  const used = count ?? 0;
  if (used >= limit) {
    const { data: oldestInWindow } = await supabase
      .from(table)
      .select("created_at")
      .eq(hashColumn, ctx.tokenHash)
      .gte("created_at", windowStartIso)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    let retryAfterSeconds = 60;
    if (oldestInWindow && typeof oldestInWindow.created_at === "string") {
      const expiresAt = Date.parse(oldestInWindow.created_at) + ONE_HOUR_MS;
      retryAfterSeconds = Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000));
    }

    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  // EXTENSION POINT (IP-hash rate limiting):
  // If `ctx.ipHash` is provided in the future, check a secondary per-IP-hash
  // hourly counter here (e.g., in Postgres or Redis) and return allowed: false
  // if that quota is exceeded. This prevents bypassing token limits by
  // clearing cookies without storing raw IP addresses.

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - used),
    retryAfterSeconds: 0,
  };
}

export function checkQuestionRateLimit(
  ctx: RateLimitContext
): Promise<RateLimitResult> {
  return checkHourlyTableLimit(
    "questions",
    "asker_hash",
    ctx,
    QUESTIONS_PER_HOUR_LIMIT
  );
}

export function checkAnswerRateLimit(
  ctx: RateLimitContext
): Promise<RateLimitResult> {
  return checkHourlyTableLimit(
    "answers",
    "answerer_hash",
    ctx,
    ANSWERS_PER_HOUR_LIMIT
  );
}

/**
 * Generous hourly rate limit for read-only polling endpoints, keyed by
 * anonymous token hash (no raw tokens or IPs stored).
 */
export function checkPollRateLimit(ctx: RateLimitContext): RateLimitResult {
  const now = Date.now();

  if (pollWindows.size > 5000) {
    for (const [key, entry] of pollWindows.entries()) {
      if (entry.resetAt <= now) {
        pollWindows.delete(key);
      }
    }
  }

  const existing = pollWindows.get(ctx.tokenHash);
  if (!existing || existing.resetAt <= now) {
    pollWindows.set(ctx.tokenHash, {
      count: 1,
      resetAt: now + ONE_HOUR_MS,
    });
    return {
      allowed: true,
      limit: POLL_PER_HOUR_LIMIT,
      remaining: POLL_PER_HOUR_LIMIT - 1,
      retryAfterSeconds: 0,
    };
  }

  if (existing.count >= POLL_PER_HOUR_LIMIT) {
    return {
      allowed: false,
      limit: POLL_PER_HOUR_LIMIT,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    limit: POLL_PER_HOUR_LIMIT,
    remaining: Math.max(0, POLL_PER_HOUR_LIMIT - existing.count),
    retryAfterSeconds: 0,
  };
}
