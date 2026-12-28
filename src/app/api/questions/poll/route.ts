import type { NextRequest } from "next/server";
import { handleApiError, noStoreJson } from "@/lib/http";
import { getOrCreateIdentity } from "@/lib/identity";
import { listNewerQuestions } from "@/lib/queries";
import { checkPollRateLimit } from "@/lib/rate-limit";
import {
  isValidIsoTimestamp,
  isValidUuid,
  type FeedCursor,
} from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const identity = getOrCreateIdentity(request);
    const rateLimit = checkPollRateLimit({ tokenHash: identity.hash });

    if (!rateLimit.allowed) {
      return noStoreJson(
        { error: "Too many poll requests. Please slow down." },
        {
          status: 429,
          tokenToSet: identity.tokenToSet,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const afterCreatedAt = searchParams.get("after_created_at");
    const afterId = searchParams.get("after_id");

    let after: FeedCursor | null = null;
    if (afterCreatedAt !== null || afterId !== null) {
      if (!isValidIsoTimestamp(afterCreatedAt) || !isValidUuid(afterId)) {
        return noStoreJson(
          { error: "Invalid after_created_at or after_id cursor." },
          { status: 400, tokenToSet: identity.tokenToSet }
        );
      }
      after = { createdAt: afterCreatedAt, id: afterId };
    }

    const viewerHash = identity.tokenToSet ? null : identity.hash;
    const result = await listNewerQuestions(viewerHash, after);

    return noStoreJson(result, { tokenToSet: identity.tokenToSet });
  } catch (error) {
    return handleApiError(error);
  }
}
