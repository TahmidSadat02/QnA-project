import type { NextRequest } from "next/server";
import { handleApiError, noStoreJson, parseJsonBody } from "@/lib/http";
import { generateAnonToken, getOptionalViewerHash } from "@/lib/identity";
import { getQuestionWithVisibleAnswers, toQuestionDTO } from "@/lib/queries";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const viewerHash = getOptionalViewerHash(request);
    const tokenToSet = viewerHash === null ? generateAnonToken() : null;

    if (!isValidUuid(id)) {
      return noStoreJson(
        { error: "Invalid question ID." },
        { status: 400, tokenToSet }
      );
    }

    const result = await getQuestionWithVisibleAnswers(id, viewerHash);
    if (!result) {
      return noStoreJson(
        { error: "Question not found." },
        { status: 404, tokenToSet }
      );
    }

    return noStoreJson(result, { tokenToSet });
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
        { error: "Only the asker can change answer privacy." },
        { status: 403 }
      );
    }

    const parsed = await parseJsonBody(request);
    if (!parsed.ok) {
      return parsed.response;
    }

    if (typeof parsed.body.answers_private !== "boolean") {
      return noStoreJson(
        { error: "answers_private must be a boolean." },
        { status: 400 }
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
        { error: "Only the asker can change answer privacy." },
        { status: 403 }
      );
    }

    const { data: updated, error: updateError } = await supabase
      .from("questions")
      .update({ answers_private: parsed.body.answers_private })
      .eq("id", id)
      .eq("asker_hash", viewerHash)
      .eq("hidden", false)
      .select("id, text, asker_hash, answers_private, created_at")
      .maybeSingle();

    if (updateError) {
      throw updateError;
    }

    if (!updated) {
      return noStoreJson({ error: "Question not found." }, { status: 404 });
    }

    const { count: visibleAnswerCount, error: countError } = await supabase
      .from("answers")
      .select("id", { count: "exact", head: true })
      .eq("question_id", id)
      .eq("hidden", false);

    if (countError) {
      throw countError;
    }

    const dto = toQuestionDTO(
      updated as {
        id: string;
        text: string;
        asker_hash: string;
        answers_private: boolean;
        created_at: string;
      },
      viewerHash,
      visibleAnswerCount ?? 0
    );

    return noStoreJson(dto);
  } catch (error) {
    return handleApiError(error);
  }
}
