import type { NextRequest } from "next/server";
import { handleApiError, noStoreJson, parseJsonBody } from "@/lib/http";
import { getOrCreateIdentity } from "@/lib/identity";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { AUTO_HIDE_REPORT_THRESHOLD, type ReportResponse } from "@/lib/types";
import { isValidReportTargetType, isValidUuid } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const identity = getOrCreateIdentity(request);
    const parsed = await parseJsonBody(request);
    if (!parsed.ok) {
      return parsed.response;
    }

    const targetType = parsed.body.target_type;
    const targetId = parsed.body.target_id;

    if (!isValidReportTargetType(targetType)) {
      return noStoreJson(
        { error: "target_type must be 'question' or 'answer'." },
        { status: 400, tokenToSet: identity.tokenToSet }
      );
    }

    if (!isValidUuid(targetId)) {
      return noStoreJson(
        { error: "Invalid target_id." },
        { status: 400, tokenToSet: identity.tokenToSet }
      );
    }

    const supabase = getSupabaseServerClient();
    const targetTable = targetType === "question" ? "questions" : "answers";

    const { data: target, error: targetError } = await supabase
      .from(targetTable)
      .select("id")
      .eq("id", targetId)
      .eq("hidden", false)
      .maybeSingle();

    if (targetError) {
      throw targetError;
    }

    if (!target) {
      return noStoreJson(
        { error: "Item not found or already hidden." },
        { status: 404, tokenToSet: identity.tokenToSet }
      );
    }

    const { error: insertError } = await supabase.from("reports").insert({
      target_type: targetType,
      target_id: targetId,
      reporter_hash: identity.hash,
    });

    if (insertError) {
      if (insertError.code === "23505") {
        return noStoreJson<ReportResponse>(
          { reported: true, already_reported: true, hidden: false },
          { status: 200, tokenToSet: identity.tokenToSet }
        );
      }
      throw insertError;
    }

    // Distinct reporter enforcement mirrors the DB trigger as a safety net.
    // The unique (target_type, target_id, reporter_hash) constraint ensures
    // row count equals distinct reporter hashes.
    const { count, error: countError } = await supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("target_type", targetType)
      .eq("target_id", targetId);

    if (countError) {
      throw countError;
    }

    const shouldHide = (count ?? 0) >= AUTO_HIDE_REPORT_THRESHOLD;
    if (shouldHide) {
      const { error: hideError } = await supabase
        .from(targetTable)
        .update({ hidden: true })
        .eq("id", targetId)
        .eq("hidden", false);

      if (hideError) {
        throw hideError;
      }
    }

    return noStoreJson<ReportResponse>(
      { reported: true, already_reported: false, hidden: shouldHide },
      { status: 201, tokenToSet: identity.tokenToSet }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
