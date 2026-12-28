import type { NextRequest } from "next/server";
import { handleApiError, noStoreJson, parseJsonBody } from "@/lib/http";
import {
  getOptionalViewerHash,
  getOrCreateIdentity,
} from "@/lib/identity";
import { checkContentModeration } from "@/lib/moderation";
import { getQuestionWithVisibleAnswers, toQuestionDTO } from "@/lib/queries";
import { checkPollRateLimit } from "@/lib/rate-limit";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  QUESTION_EDIT_WINDOW_MINUTES,
  QUESTION_EDIT_WINDOW_MS,
  QUESTION_MAX_LENGTH,
} from "@/lib/types";
import { isValidUuid, validateTextInput } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface QuestionOwnerRow {
  id: string;
  text: string;
  asker_hash: string;
  answers_private: boolean;
  created_at: string;
  edited_at: string | null;
}

const QUESTION_OWNER_COLUMNS =
  "id, text, asker_hash, answers_private, created_at, edited_at";

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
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

    const viewerHash = identity.tokenToSet ? null : identity.hash;

    if (!isValidUuid(id)) {
      return noStoreJson(
        { error: "Invalid question ID." },
        { status: 400, tokenToSet: identity.tokenToSet }
      );
    }

    const result = await getQuestionWithVisibleAnswers(id, viewerHash);
    if (!result) {
      return noStoreJson(
        { error: "Question not found." },
        { status: 404, tokenToSet: identity.tokenToSet }
      );
    }

    return noStoreJson(result, { tokenToSet: identity.tokenToSet });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return noStoreJson({ error: "Invalid question ID." }, { status: 400 });
    }

    const viewerHash = getOptionalViewerHash(request);
    if (!viewerHash) {
      return noStoreJson(
        { error: "Only the asker can update this question." },
        { status: 403 }
      );
    }

    const parsed = await parseJsonBody(request);
    if (!parsed.ok) {
      return parsed.response;
    }

    const hasAnswersPrivate = "answers_private" in parsed.body;
    const hasText = "text" in parsed.body;

    if (!hasAnswersPrivate && !hasText) {
      return noStoreJson(
        { error: "Provide text or answers_private to update." },
        { status: 400 }
      );
    }

    if (hasAnswersPrivate && typeof parsed.body.answers_private !== "boolean") {
      return noStoreJson(
        { error: "answers_private must be a boolean." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();
    const { data: existingData, error: fetchError } = await supabase
      .from("questions")
      .select(QUESTION_OWNER_COLUMNS)
      .eq("id", id)
      .eq("hidden", false)
      .maybeSingle();

    if (fetchError) {
      throw fetchError;
    }

    if (!existingData) {
      return noStoreJson({ error: "Question not found." }, { status: 404 });
    }

    const existing = existingData as QuestionOwnerRow;
    if (existing.asker_hash !== viewerHash) {
      return noStoreJson(
        { error: "Only the asker can update this question." },
        { status: 403 }
      );
    }

    const updates: {
      answers_private?: boolean;
      text?: string;
      edited_at?: string;
    } = {};

    if (hasText) {
      const createdAtMs = Date.parse(existing.created_at);
      if (
        Number.isNaN(createdAtMs) ||
        Date.now() - createdAtMs > QUESTION_EDIT_WINDOW_MS
      ) {
        return noStoreJson(
          {
            error: `Questions can only be edited within ${QUESTION_EDIT_WINDOW_MINUTES} minutes of posting.`,
          },
          { status: 403 }
        );
      }

      const validated = validateTextInput(
        parsed.body.text,
        QUESTION_MAX_LENGTH,
        "Question"
      );
      if (!validated.ok) {
        return noStoreJson({ error: validated.error }, { status: 400 });
      }

      const moderation = checkContentModeration(validated.text);
      if (!moderation.allowed) {
        return noStoreJson(
          { error: moderation.reason ?? "This question is not allowed." },
          { status: 400 }
        );
      }

      if (validated.text !== existing.text) {
        updates.text = validated.text;
        updates.edited_at = new Date().toISOString();
      }
    }

    if (hasAnswersPrivate) {
      updates.answers_private = parsed.body.answers_private as boolean;
    }

    let resultRow = existing;
    if (Object.keys(updates).length > 0) {
      const { data: updated, error: updateError } = await supabase
        .from("questions")
        .update(updates)
        .eq("id", id)
        .eq("asker_hash", viewerHash)
        .eq("hidden", false)
        .select(QUESTION_OWNER_COLUMNS)
        .maybeSingle();

      if (updateError) {
        throw updateError;
      }

      if (!updated) {
        return noStoreJson({ error: "Question not found." }, { status: 404 });
      }

      resultRow = updated as QuestionOwnerRow;
    }

    const { count: visibleAnswerCount, error: countError } = await supabase
      .from("answers")
      .select("id", { count: "exact", head: true })
      .eq("question_id", id)
      .eq("hidden", false);

    if (countError) {
      throw countError;
    }

    const dto = toQuestionDTO(resultRow, viewerHash, visibleAnswerCount ?? 0);
    return noStoreJson(dto);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return noStoreJson({ error: "Invalid question ID." }, { status: 400 });
    }

    const viewerHash = getOptionalViewerHash(request);
    if (!viewerHash) {
      return noStoreJson(
        { error: "Only the asker can delete this question." },
        { status: 403 }
      );
    }

    const supabase = getSupabaseServerClient();
    const { data: existing, error: fetchError } = await supabase
      .from("questions")
      .select("id, asker_hash")
      .eq("id", id)
      .eq("hidden", false)
      .maybeSingle();

    if (fetchError) {
      throw fetchError;
    }

    if (!existing) {
      return noStoreJson({ error: "Question not found." }, { status: 404 });
    }

    if ((existing as { asker_hash: string }).asker_hash !== viewerHash) {
      return noStoreJson(
        { error: "Only the asker can delete this question." },
        { status: 403 }
      );
    }

    const { data: deleted, error: deleteError } = await supabase
      .from("questions")
      .delete()
      .eq("id", id)
      .eq("asker_hash", viewerHash)
      .eq("hidden", false)
      .select("id")
      .maybeSingle();

    if (deleteError) {
      throw deleteError;
    }

    if (!deleted) {
      return noStoreJson({ error: "Question not found." }, { status: 404 });
    }

    return noStoreJson({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
