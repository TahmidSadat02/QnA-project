import type { NextRequest } from "next/server";
import { handleApiError, noStoreJson, parseJsonBody } from "@/lib/http";
import {
  generateAnonToken,
  getOptionalViewerHash,
  getOrCreateIdentity,
} from "@/lib/identity";
import { checkContentModeration } from "@/lib/moderation";
import { listQuestions, toQuestionDTO } from "@/lib/queries";
import { checkQuestionRateLimit } from "@/lib/rate-limit";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { QUESTION_MAX_LENGTH } from "@/lib/types";
import {
  decodeCursor,
  parseFeedLimit,
  validateTextInput,
} from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const viewerHash = getOptionalViewerHash(request);
    const tokenToSet = viewerHash === null ? generateAnonToken() : null;

    const searchParams = request.nextUrl.searchParams;
    const limit = parseFeedLimit(searchParams.get("limit"));
    const cursorParam = searchParams.get("cursor");
    const cursor = decodeCursor(cursorParam);

    if (cursorParam && !cursor) {
      return noStoreJson(
        { error: "Invalid pagination cursor." },
        { status: 400, tokenToSet }
      );
    }

    const result = await listQuestions(viewerHash, { limit, cursor });
    return noStoreJson(result, { tokenToSet });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const identity = getOrCreateIdentity(request);
    const parsed = await parseJsonBody(request);
    if (!parsed.ok) {
      return parsed.response;
    }

    const validated = validateTextInput(
      parsed.body.text,
      QUESTION_MAX_LENGTH,
      "Question"
    );
    if (!validated.ok) {
      return noStoreJson(
        { error: validated.error },
        { status: 400, tokenToSet: identity.tokenToSet }
      );
    }

    const moderation = checkContentModeration(validated.text);
    if (!moderation.allowed) {
      return noStoreJson(
        { error: moderation.reason ?? "This question is not allowed." },
        { status: 400, tokenToSet: identity.tokenToSet }
      );
    }

    const rateLimit = await checkQuestionRateLimit({
      tokenHash: identity.hash,
    });
    if (!rateLimit.allowed) {
      const minutes = Math.max(1, Math.ceil(rateLimit.retryAfterSeconds / 60));
      return noStoreJson(
        {
          error: `Rate limit reached (${rateLimit.limit} questions per hour). Try again in about ${minutes} min.`,
        },
        {
          status: 429,
          tokenToSet: identity.tokenToSet,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("questions")
      .insert({
        text: validated.text,
        asker_hash: identity.hash,
      })
      .select("id, text, asker_hash, answers_private, created_at, edited_at")
      .single();

    if (error) {
      throw error;
    }

    const dto = toQuestionDTO(
      data as {
        id: string;
        text: string;
        asker_hash: string;
        answers_private: boolean;
        created_at: string;
        edited_at: string | null;
      },
      identity.hash,
      0
    );

    return noStoreJson(dto, {
      status: 201,
      tokenToSet: identity.tokenToSet,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
