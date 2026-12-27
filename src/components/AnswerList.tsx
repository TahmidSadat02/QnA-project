"use client";

import { formatAnswerCount, formatRelativeTime } from "@/lib/format";
import type { AnswerDTO } from "@/lib/types";
import { ReportButton } from "./ReportButton";

interface AnswerListProps {
  answers: AnswerDTO[];
  answersPrivate: boolean;
  isAsker: boolean;
  onHidden: (id: string) => void;
}

export function AnswerList({
  answers,
  answersPrivate,
  isAsker,
  onHidden,
}: AnswerListProps) {
  const showTotalCount = !answersPrivate || isAsker;

  return (
    <section aria-label="Answers" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium text-[var(--text-muted)]">
          {showTotalCount
            ? formatAnswerCount(answers.length)
            : answers.length > 0
              ? "Your answer"
              : "Answers"}
        </h2>
      </div>

      {answersPrivate ? (
        <p className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
          {isAsker
            ? "Answers are private. Only you can see everyone's answers."
            : "The asker made answers private. You can only see your own answer."}
        </p>
      ) : null}

      {answers.length === 0 ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--text-muted)]">
          {answersPrivate && !isAsker
            ? "You have not posted an answer yet."
            : "No answers yet. Be the first to answer."}
        </div>
      ) : (
        <ul className="space-y-3">
          {answers.map((answer) => (
            <li key={answer.id}>
              <article className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text)] sm:text-base">
                  {answer.text}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <time dateTime={answer.created_at} suppressHydrationWarning>
                      {formatRelativeTime(answer.created_at)}
                    </time>
                    {answer.is_mine ? (
                      <span className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[11px]">
                        Your answer
                      </span>
                    ) : null}
                  </div>

                  <ReportButton
                    targetType="answer"
                    targetId={answer.id}
                    onHidden={() => onHidden(answer.id)}
                  />
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
