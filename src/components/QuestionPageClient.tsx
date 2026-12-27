"use client";

import Link from "next/link";
import { useState } from "react";
import { formatRelativeTime } from "@/lib/format";
import type { AnswerDTO, QuestionDTO } from "@/lib/types";
import { AnswerForm } from "./AnswerForm";
import { AnswerList } from "./AnswerList";
import { PrivacyToggle } from "./PrivacyToggle";
import { ReportButton } from "./ReportButton";

interface QuestionPageClientProps {
  initialQuestion: QuestionDTO;
  initialAnswers: AnswerDTO[];
}

export function QuestionPageClient({
  initialQuestion,
  initialAnswers,
}: QuestionPageClientProps) {
  const [question, setQuestion] = useState<QuestionDTO>(initialQuestion);
  const [answers, setAnswers] = useState<AnswerDTO[]>(initialAnswers);
  const [questionHidden, setQuestionHidden] = useState(false);

  const handleAnswerCreated = (answer: AnswerDTO) => {
    setAnswers((prev) => [...prev, answer]);
    setQuestion((prev) =>
      prev.answer_count === null
        ? prev
        : { ...prev, answer_count: prev.answer_count + 1 }
    );
  };

  const handleAnswerHidden = (hiddenId: string) => {
    setAnswers((prev) => prev.filter((item) => item.id !== hiddenId));
    setQuestion((prev) =>
      prev.answer_count === null
        ? prev
        : { ...prev, answer_count: Math.max(0, prev.answer_count - 1) }
    );
  };

  if (questionHidden) {
    return (
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
        <h1 className="text-lg font-semibold tracking-tight">
          Question hidden
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
          This question has been hidden after receiving community reports.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-11 items-center rounded-md border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)]"
        >
          Back to feed
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex min-h-10 items-center text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
        >
          Back to feed
        </Link>
      </div>

      <article className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
        <h1 className="whitespace-pre-wrap break-words text-lg font-normal leading-relaxed text-[var(--text)] sm:text-xl">
          {question.text}
        </h1>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <time dateTime={question.created_at} suppressHydrationWarning>
              {formatRelativeTime(question.created_at)}
            </time>
            {question.answers_private ? (
              <span className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[11px]">
                Answers private
              </span>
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
            onHidden={() => setQuestionHidden(true)}
          />
        </div>

        {question.is_mine ? (
          <PrivacyToggle
            questionId={question.id}
            answersPrivate={question.answers_private}
            onUpdated={setQuestion}
          />
        ) : null}
      </article>

      <AnswerForm questionId={question.id} onCreated={handleAnswerCreated} />

      <AnswerList
        answers={answers}
        answersPrivate={question.answers_private}
        isAsker={question.is_mine}
        onHidden={handleAnswerHidden}
      />
    </div>
  );
}
