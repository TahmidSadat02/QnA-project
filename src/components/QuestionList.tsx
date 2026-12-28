"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatAnswerCount, formatRelativeTime } from "@/lib/format";
import {
  QUESTION_EDIT_WINDOW_MS,
  QUESTION_MAX_LENGTH,
  type QuestionDTO,
} from "@/lib/types";
import { Badge } from "./Badge";
import { DeleteConfirm } from "./DeleteConfirm";
import { InlineEditForm } from "./InlineEditForm";
import { ReportButton } from "./ReportButton";

interface QuestionListProps {
  questions: QuestionDTO[];
  hasMore: boolean;
  loadingMore: boolean;
  loadMoreError: string | null;
  onLoadMore: () => void;
  onUpdated: (question: QuestionDTO) => void;
  onRemoved: (id: string) => void;
}

export function QuestionList({
  questions,
  hasMore,
  loadingMore,
  loadMoreError,
  onLoadMore,
  onUpdated,
  onRemoved,
}: QuestionListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const updateNow = () => setNowMs(Date.now());
    const initTimer = window.setTimeout(updateNow, 0);
    const interval = window.setInterval(updateNow, 30_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, []);

  const canEditQuestion = (question: QuestionDTO): boolean => {
    if (!question.is_mine || nowMs === null) return false;
    const createdMs = Date.parse(question.created_at);
    return !Number.isNaN(createdMs) && nowMs - createdMs <= QUESTION_EDIT_WINDOW_MS;
  };

  const handleSaveEdit = async (
    questionId: string,
    nextText: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      const response = await fetch(`/api/questions/${questionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: nextText }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (QuestionDTO & { error?: string })
        | null;

      if (!response.ok || !payload || typeof payload.id !== "string") {
        return {
          ok: false,
          error: payload?.error ?? "Could not update question.",
        };
      }

      onUpdated(payload);
      setEditingId(null);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error. Please try again." };
    }
  };

  const handleDelete = async (
    questionId: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      const response = await fetch(`/api/questions/${questionId}`, {
        method: "DELETE",
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        return {
          ok: false,
          error: payload?.error ?? "Could not delete question.",
        };
      }

      onRemoved(questionId);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error. Please try again." };
    }
  };

  if (questions.length === 0) {
    return (
      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-8 text-center">
        <p className="text-sm text-[var(--text-muted)]">
          No questions yet. Ask the first one above.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Newest questions" className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Newest questions
        </h2>
      </div>

      <ul className="space-y-5">
        {questions.map((question) => {
          const isEditing = editingId === question.id;
          const showEditButton = canEditQuestion(question);

          return (
            <li key={question.id}>
              <article className="question-card rounded-xl p-5 transition-colors hover:border-[var(--border-strong)] sm:p-6">
                {question.is_mine || question.answers_private ? (
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    {question.is_mine ? <Badge>Yours</Badge> : null}
                    {question.answers_private ? (
                      <Badge>Private answers</Badge>
                    ) : null}
                  </div>
                ) : null}

                {isEditing ? (
                  <InlineEditForm
                    initialText={question.text}
                    maxLength={QUESTION_MAX_LENGTH}
                    label="question"
                    onSave={(nextText) => handleSaveEdit(question.id, nextText)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <Link
                    href={`/q/${question.id}`}
                    className="block whitespace-pre-wrap break-words text-xl font-semibold leading-[1.55] tracking-[-0.01em] text-[var(--text)] transition-colors hover:text-[var(--accent)] sm:text-[1.35rem]"
                  >
                    {question.text}
                  </Link>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                    <span className="font-medium">
                      {question.answer_count !== null
                        ? formatAnswerCount(question.answer_count)
                        : "Answers private"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <time
                      dateTime={question.created_at}
                      suppressHydrationWarning
                    >
                      {formatRelativeTime(question.created_at)}
                    </time>
                    {question.edited_at ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span title="Edited">edited</span>
                      </>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {question.is_mine && !isEditing ? (
                      <>
                        {showEditButton ? (
                          <button
                            type="button"
                            onClick={() => setEditingId(question.id)}
                            aria-label="Edit this question"
                            className="inline-flex min-h-8 items-center rounded px-2 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                          >
                            Edit
                          </button>
                        ) : null}
                        <DeleteConfirm
                          targetType="question"
                          onDelete={() => handleDelete(question.id)}
                        />
                      </>
                    ) : null}
                    <ReportButton
                      targetType="question"
                      targetId={question.id}
                      onHidden={() => onRemoved(question.id)}
                    />
                    <Link
                      href={`/q/${question.id}#answer`}
                      className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
                    >
                      Answer
                    </Link>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {loadMoreError ? (
        <p className="text-xs text-[var(--danger)]" role="status">
          {loadMoreError}
        </p>
      ) : null}

      {hasMore ? (
        <div className="pt-2">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--accent)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-60"
          >
            {loadingMore ? "Loading..." : "Load more"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
