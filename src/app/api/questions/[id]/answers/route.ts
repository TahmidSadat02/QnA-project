import type { NextRequest } from "next/server";
import { handleApiError, noStoreJson, parseJsonBody } from "@/lib/http";
import { getOrCreateIdentity } from "@/lib/identity";
import { checkContentModeration } from "@/lib/moderation";
import { toAnswerDTO } from "@/lib/queries";
import { checkAnswerRateLimit } from "@/lib/rate-limit";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { ANSWER_MAX_LENGTH } from "@/lib/types";
import { isValidUuid, validateTextInput } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id: questionId } = await context.params;
    const identity = getOrCreateIdentity(request);

    if (!isValidUuid(questionId)) {
      return noStoreJson(
        { error: "Invalid question ID." },
        { status: 400, tokenToSet: identity.tokenToSet }
      );
    }

    const parsed = await parseJsonBody(request);
    if (!parsed.ok) {
      return parsed.response;
    }

    const validated = validateTextInput(
      parsed.body.text,
      ANSWER_MAX_LENGTH,
      "Answer"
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
        { error: moderation.reason ?? "This answer is not allowed." },
        { status: 400, tokenToSet: identity.tokenToSet }
      );
    }

    const supabase = getSupabaseServerClient();
    const { data: question, error: questionError } = await supabase
      .from("questions")
      .select("id")
      .eq("id", questionId)
      .eq("hidden", false)
      .maybeSingle();

    if (questionError) {
      throw questionError;
    }

    if (!question) {
      return noStoreJson(
        { error: "Question not found." },
        { status: 404, tokenToSet: identity.tokenToSet }
      );
    }

    const rateLimit = await checkAnswerRateLimit({
      tokenHash: identity.hash,
    });
    if (!rateLimit.allowed) {
      const minutes = Math.max(1, Math.ceil(rateLimit.retryAfterSeconds / 60));
      return noStoreJson(
        {
          error: `Rate limit reached (${rateLimit.limit} answers per hour). Try again in about ${minutes} min.`,
        },
        {
          status: 429,
          tokenToSet: identity.tokenToSet,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const { data, error } = await supabase
      .from("answers")
      .insert({
        question_id: questionId,
        text: validated.text,
        answerer_hash: identity.hash,
      })
      .select("id, question_id, text, answerer_hash, created_at, edited_at")
      .single();

    if (error) {
      throw error;
    }

    const dto = toAnswerDTO(
      data as {
        id: string;
        question_id: string;
        text: string;
        answerer_hash: string;
        created_at: string;
        edited_at: string | null;
      },
      identity.hash
    );

    return noStoreJson(dto, {
      status: 201,
      tokenToSet: identity.tokenToSet,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
