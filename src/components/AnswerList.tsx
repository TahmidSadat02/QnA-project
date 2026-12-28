"use client";

import { formatRelativeTime } from "@/lib/format";
import type { AnswerDTO } from "@/lib/types";
import { Badge } from "./Badge";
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
    <section aria-label="Answers" className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight text-[var(--text)]">
          {showTotalCount ? `Answers (${answers.length})` : "Answers"}
        </h2>
      </div>

      {answersPrivate ? (
        <p className="ml-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-muted)] sm:ml-4">
          {isAsker
            ? "Answers are private. Only you can see everyone's answers."
            : "The asker made answers private. You can only see your own answer."}
        </p>
      ) : null}

      {answers.length === 0 ? (
        <div className="ml-2 border-l-2 border-[var(--answer-line)] py-2 pl-4 text-sm text-[var(--text-muted)] sm:ml-4 sm:pl-5">
          {answersPrivate && !isAsker
            ? "You have not posted an answer yet."
            : "No answers yet. Write the first answer below."}
        </div>
      ) : (
        <ul className="ml-2 space-y-6 sm:ml-4">
          {answers.map((answer) => (
            <li key={answer.id}>
              <article className="border-l-2 border-[var(--answer-line)] py-0.5 pl-4 sm:pl-5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                  <span className="font-medium">Anonymous</span>
                  {answer.is_mine ? <Badge>Your answer</Badge> : null}
                  <span aria-hidden="true">·</span>
                  <time dateTime={answer.created_at} suppressHydrationWarning>
                    {formatRelativeTime(answer.created_at)}
                  </time>
                </div>

                <p className="mt-2 whitespace-pre-wrap break-words text-[0.95rem] font-normal leading-relaxed text-[var(--text)]">
                  {answer.text}
                </p>

                <div className="mt-2 -ml-2">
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
