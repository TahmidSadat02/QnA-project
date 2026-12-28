import "server-only";

import { getSupabaseServerClient } from "./supabase/server";
import type {
  AnswerDTO,
  QuestionDetailResponse,
  QuestionDTO,
  QuestionListResponse,
  QuestionPollResponse,
} from "./types";
import { encodeCursor, type FeedCursor } from "./validation";

/** Internal DB row shapes (hashes stay strictly inside server code). */
interface QuestionRow {
  id: string;
  text: string;
  asker_hash: string;
  answers_private: boolean;
  created_at: string;
  edited_at: string | null;
}

interface AnswerRow {
  id: string;
  question_id: string;
  text: string;
  answerer_hash: string;
  created_at: string;
  edited_at: string | null;
}

interface AnswerCountRow {
  question_id: string;
  answer_count: number;
}

const QUESTION_SELECT_COLUMNS =
  "id, text, asker_hash, answers_private, created_at, edited_at";
const ANSWER_SELECT_COLUMNS =
  "id, question_id, text, answerer_hash, created_at, edited_at";

export function toQuestionDTO(
  row: QuestionRow,
  viewerHash: string | null,
  answerCount: number | null
): QuestionDTO {
  const isMine = viewerHash !== null && row.asker_hash === viewerHash;
  return {
    id: row.id,
    text: row.text,
    answers_private: row.answers_private,
    created_at: row.created_at,
    edited_at: row.edited_at ?? null,
    is_mine: isMine,
    answer_count: row.answers_private && !isMine ? null : answerCount,
  };
}

export function toAnswerDTO(
  row: AnswerRow,
  viewerHash: string | null
): AnswerDTO {
  return {
    id: row.id,
    question_id: row.question_id,
    text: row.text,
    created_at: row.created_at,
    edited_at: row.edited_at ?? null,
    is_mine: viewerHash !== null && row.answerer_hash === viewerHash,
  };
}

export async function listQuestions(
  viewerHash: string | null,
  options: { limit: number; cursor: FeedCursor | null }
): Promise<QuestionListResponse> {
  const supabase = getSupabaseServerClient();

  let query = supabase
    .from("questions")
    .select(QUESTION_SELECT_COLUMNS)
    .eq("hidden", false);

  if (options.cursor) {
    // Both cursor fields are strictly validated (ISO timestamp + UUID) in decodeCursor.
    query = query.or(
      `created_at.lt.${options.cursor.createdAt},and(created_at.eq.${options.cursor.createdAt},id.lt.${options.cursor.id})`
    );
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(options.limit + 1);

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as QuestionRow[];
  const hasMore = rows.length > options.limit;
  const pageRows = hasMore ? rows.slice(0, options.limit) : rows;

  // Only request counts for questions where the viewer is allowed to see counts.
  const countableIds = pageRows
    .filter(
      (row) =>
        !row.answers_private ||
        (viewerHash !== null && row.asker_hash === viewerHash)
    )
    .map((row) => row.id);

  const countMap = new Map<string, number>();
  if (countableIds.length > 0) {
    const { data: countsData, error: countsError } = await supabase.rpc(
      "get_visible_answer_counts",
      { p_question_ids: countableIds }
    );

    if (countsError) {
      throw countsError;
    }

    for (const item of (countsData ?? []) as AnswerCountRow[]) {
      countMap.set(item.question_id, item.answer_count);
    }
  }

  const questions = pageRows.map((row) => {
    const canSeeCount =
      !row.answers_private ||
      (viewerHash !== null && row.asker_hash === viewerHash);
    const count = canSeeCount ? (countMap.get(row.id) ?? 0) : null;
    return toQuestionDTO(row, viewerHash, count);
  });

  const lastRow = pageRows.at(-1);
  const nextCursor =
    hasMore && lastRow ? encodeCursor(lastRow.created_at, lastRow.id) : null;

  return { questions, next_cursor: nextCursor };
}

/**
 * Returns non-hidden questions newer than `after` (or newest visible questions
 * if the feed is currently empty), without exposing hashes or private counts.
 */
export async function listNewerQuestions(
  viewerHash: string | null,
  after: FeedCursor | null,
  limit = 20
): Promise<QuestionPollResponse> {
  const supabase = getSupabaseServerClient();

  let query = supabase
    .from("questions")
    .select(QUESTION_SELECT_COLUMNS, { count: "exact" })
    .eq("hidden", false);

  if (after) {
    // Both fields are strictly validated (ISO timestamp + UUID).
    query = query.or(
      `created_at.gt.${after.createdAt},and(created_at.eq.${after.createdAt},id.gt.${after.id})`
    );
  }

  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as QuestionRow[];
  const countableIds = rows
    .filter(
      (row) =>
        !row.answers_private ||
        (viewerHash !== null && row.asker_hash === viewerHash)
    )
    .map((row) => row.id);

  const countMap = new Map<string, number>();
  if (countableIds.length > 0) {
    const { data: countsData, error: countsError } = await supabase.rpc(
      "get_visible_answer_counts",
      { p_question_ids: countableIds }
    );

    if (countsError) {
      throw countsError;
    }

    for (const item of (countsData ?? []) as AnswerCountRow[]) {
      countMap.set(item.question_id, item.answer_count);
    }
  }

  const questions = rows.map((row) => {
    const canSeeCount =
      !row.answers_private ||
      (viewerHash !== null && row.asker_hash === viewerHash);
    const answerCount = canSeeCount ? (countMap.get(row.id) ?? 0) : null;
    return toQuestionDTO(row, viewerHash, answerCount);
  });

  return {
    count: count ?? questions.length,
    questions,
  };
}

/**
 * Fetches a single non-hidden question and its visible answers.
 *
 * Security guarantee:
 * When `answers_private` is true and the viewer is not the asker, the Postgres
 * query itself filters `answerer_hash = viewerHash` (or skips the query when
 * there is no viewer cookie), so other users' answers are never fetched or
 * returned from the server.
 */
export async function getQuestionWithVisibleAnswers(
  questionId: string,
  viewerHash: string | null
): Promise<QuestionDetailResponse | null> {
  const supabase = getSupabaseServerClient();

  const { data: questionData, error: questionError } = await supabase
    .from("questions")
    .select(QUESTION_SELECT_COLUMNS)
    .eq("id", questionId)
    .eq("hidden", false)
    .maybeSingle();

  if (questionError) {
    throw questionError;
  }

  if (!questionData) {
    return null;
  }

  const questionRow = questionData as QuestionRow;
  const isAsker = viewerHash !== null && questionRow.asker_hash === viewerHash;

  if (questionRow.answers_private && !isAsker) {
    if (viewerHash === null) {
      return {
        question: toQuestionDTO(questionRow, viewerHash, null),
        answers: [],
      };
    }

    const { data: ownAnswerData, error: ownAnswerError } = await supabase
      .from("answers")
      .select(ANSWER_SELECT_COLUMNS)
      .eq("question_id", questionId)
      .eq("hidden", false)
      .eq("answerer_hash", viewerHash)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });

    if (ownAnswerError) {
      throw ownAnswerError;
    }

    const ownAnswers = ((ownAnswerData ?? []) as AnswerRow[]).map((row) =>
      toAnswerDTO(row, viewerHash)
    );

    return {
      question: toQuestionDTO(questionRow, viewerHash, null),
      answers: ownAnswers,
    };
  }

  const { data: answersData, error: answersError } = await supabase
    .from("answers")
    .select(ANSWER_SELECT_COLUMNS)
    .eq("question_id", questionId)
    .eq("hidden", false)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (answersError) {
    throw answersError;
  }

  const answers = ((answersData ?? []) as AnswerRow[]).map((row) =>
    toAnswerDTO(row, viewerHash)
  );

  return {
    question: toQuestionDTO(questionRow, viewerHash, answers.length),
    answers,
  };
}
