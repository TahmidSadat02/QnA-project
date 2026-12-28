"use client";

import Link from "next/link";
import { useState } from "react";
import { formatRelativeTime } from "@/lib/format";
import type { AnswerDTO, QuestionDTO } from "@/lib/types";
import { AnswerForm } from "./AnswerForm";
import { AnswerList } from "./AnswerList";
import { Badge } from "./Badge";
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
      <section className="question-card rounded-xl p-6 sm:p-8">
        <h1 className="text-xl font-bold tracking-tight">Question hidden</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
          This question has been hidden after receiving community reports.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          Back to feed
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/"
          className="inline-flex min-h-9 items-center text-sm font-medium text-[var(--accent)] transition-colors hover:text-[var(--accent-hover)]"
        >
          Back to feed
        </Link>
      </div>

      <article className="question-card rounded-xl p-6 sm:p-8">
        {question.is_mine || question.answers_private ? (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {question.is_mine ? <Badge>Yours</Badge> : null}
            {question.answers_private ? <Badge>Private answers</Badge> : null}
          </div>
        ) : null}

        <h1 className="whitespace-pre-wrap break-words text-2xl font-bold leading-[1.4] tracking-[-0.015em] text-[var(--text)] sm:text-[1.7rem]">
          {question.text}
        </h1>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)]">
          <time dateTime={question.created_at} suppressHydrationWarning>
            {formatRelativeTime(question.created_at)}
          </time>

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

      <AnswerList
        answers={answers}
        answersPrivate={question.answers_private}
        isAsker={question.is_mine}
        onHidden={handleAnswerHidden}
      />

      <AnswerForm questionId={question.id} onCreated={handleAnswerCreated} />
    </div>
  );
}
