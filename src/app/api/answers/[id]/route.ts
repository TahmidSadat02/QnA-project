import type { NextRequest } from "next/server";
import { handleApiError, noStoreJson, parseJsonBody } from "@/lib/http";
import { getOptionalViewerHash } from "@/lib/identity";
import { checkContentModeration } from "@/lib/moderation";
import { toAnswerDTO } from "@/lib/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { ANSWER_MAX_LENGTH } from "@/lib/types";
import { isValidUuid, validateTextInput } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface AnswerOwnerRow {
  id: string;
  question_id: string;
  text: string;
  answerer_hash: string;
  created_at: string;
  edited_at: string | null;
}

const ANSWER_OWNER_COLUMNS =
  "id, question_id, text, answerer_hash, created_at, edited_at";

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return noStoreJson({ error: "Invalid answer ID." }, { status: 400 });
    }

    const viewerHash = getOptionalViewerHash(request);
    if (!viewerHash) {
      return noStoreJson(
        { error: "Only the author can edit this answer." },
        { status: 403 }
      );
    }

    const parsed = await parseJsonBody(request);
    if (!parsed.ok) {
      return parsed.response;
    }

    const supabase = getSupabaseServerClient();
    const { data: existingData, error: fetchError } = await supabase
      .from("answers")
      .select(ANSWER_OWNER_COLUMNS)
      .eq("id", id)
      .eq("hidden", false)
      .maybeSingle();

    if (fetchError) {
      throw fetchError;
    }

    if (!existingData) {
      return noStoreJson({ error: "Answer not found." }, { status: 404 });
    }

    const existing = existingData as AnswerOwnerRow;
    if (existing.answerer_hash !== viewerHash) {
      return noStoreJson(
        { error: "Only the author can edit this answer." },
        { status: 403 }
      );
    }

    const validated = validateTextInput(
      parsed.body.text,
      ANSWER_MAX_LENGTH,
      "Answer"
    );
    if (!validated.ok) {
      return noStoreJson({ error: validated.error }, { status: 400 });
    }

    const moderation = checkContentModeration(validated.text);
    if (!moderation.allowed) {
      return noStoreJson(
        { error: moderation.reason ?? "This answer is not allowed." },
        { status: 400 }
      );
    }

    if (validated.text === existing.text) {
      return noStoreJson(toAnswerDTO(existing, viewerHash));
    }

    const { data: updated, error: updateError } = await supabase
      .from("answers")
      .update({
        text: validated.text,
        edited_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("answerer_hash", viewerHash)
      .eq("hidden", false)
      .select(ANSWER_OWNER_COLUMNS)
      .maybeSingle();

    if (updateError) {
      throw updateError;
    }

    if (!updated) {
      return noStoreJson({ error: "Answer not found." }, { status: 404 });
    }

    return noStoreJson(toAnswerDTO(updated as AnswerOwnerRow, viewerHash));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return noStoreJson({ error: "Invalid answer ID." }, { status: 400 });
    }

    const viewerHash = getOptionalViewerHash(request);
    if (!viewerHash) {
      return noStoreJson(
        { error: "Only the author can delete this answer." },
        { status: 403 }
      );
    }

    const supabase = getSupabaseServerClient();
    const { data: existing, error: fetchError } = await supabase
      .from("answers")
      .select("id, answerer_hash")
      .eq("id", id)
      .eq("hidden", false)
      .maybeSingle();

    if (fetchError) {
      throw fetchError;
    }

    if (!existing) {
      return noStoreJson({ error: "Answer not found." }, { status: 404 });
    }

    if ((existing as { answerer_hash: string }).answerer_hash !== viewerHash) {
      return noStoreJson(
        { error: "Only the author can delete this answer." },
        { status: 403 }
      );
    }

    const { data: deleted, error: deleteError } = await supabase
      .from("answers")
      .delete()
      .eq("id", id)
      .eq("answerer_hash", viewerHash)
      .eq("hidden", false)
      .select("id")
      .maybeSingle();

    if (deleteError) {
      throw deleteError;
    }

    if (!deleted) {
      return noStoreJson({ error: "Answer not found." }, { status: 404 });
    }

    return noStoreJson({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
