"use client";

import Link from "next/link";
import { formatAnswerCount, formatRelativeTime } from "@/lib/format";
import type { QuestionDTO } from "@/lib/types";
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
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
        <p className="text-sm text-[var(--text-muted)]">
          No questions yet. Ask the first one above.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Newest questions" className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-medium text-[var(--text-muted)]">
          Newest questions
        </h2>
      </div>

      <ul className="space-y-3">
        {questions.map((question) => (
          <li key={question.id}>
            <article className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--border-strong)] sm:p-5">
              <Link
                href={`/q/${question.id}`}
                className="block whitespace-pre-wrap break-words text-base leading-relaxed text-[var(--text)]"
              >
                {question.text}
              </Link>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <time dateTime={question.created_at} suppressHydrationWarning>
                    {formatRelativeTime(question.created_at)}
                  </time>

                  {question.answers_private ? (
                    <span className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[11px]">
                      Answers private
                    </span>
                  ) : null}

                  {question.answer_count !== null ? (
                    <Link
                      href={`/q/${question.id}`}
                      className="hover:text-[var(--text)]"
                    >
                      {formatAnswerCount(question.answer_count)}
                    </Link>
                  ) : null}

                  {question.is_mine ? (
                    <span className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[11px]">
                      Yours
                    </span>
                  ) : null}
                </div>

                <ReportButton
                  targetType="question"
                  targetId={question.id}
                  onHidden={() => onHidden(question.id)}
                />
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
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-60"
          >
            {loadingMore ? "Loading..." : "Load more"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
