"use client";

import Link from "next/link";
import { formatAnswerCount, formatRelativeTime } from "@/lib/format";
import type { QuestionDTO } from "@/lib/types";
import { Badge } from "./Badge";
import { ReportButton } from "./ReportButton";

interface QuestionListProps {
  questions: QuestionDTO[];
  hasMore: boolean;
  loadingMore: boolean;
  loadMoreError: string | null;
  onLoadMore: () => void;
  onHidden: (id: string) => void;
}

export function QuestionList({
  questions,
  hasMore,
  loadingMore,
  loadMoreError,
  onLoadMore,
  onHidden,
}: QuestionListProps) {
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
        {questions.map((question) => (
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

              <Link
                href={`/q/${question.id}`}
                className="block whitespace-pre-wrap break-words text-xl font-bold leading-[1.45] tracking-[-0.01em] text-[var(--text)] transition-colors hover:text-[var(--accent)] sm:text-[1.35rem]"
              >
                {question.text}
              </Link>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                  <span className="font-medium">
                    {question.answer_count !== null
                      ? formatAnswerCount(question.answer_count)
                      : "Answers private"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={question.created_at} suppressHydrationWarning>
                    {formatRelativeTime(question.created_at)}
                  </time>
                </div>

                <div className="flex items-center gap-2">
                  <ReportButton
                    targetType="question"
                    targetId={question.id}
                    onHidden={() => onHidden(question.id)}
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
        ))}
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
