"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatRelativeTime } from "@/lib/format";
import {
  QUESTION_EDIT_WINDOW_MS,
  QUESTION_MAX_LENGTH,
  type AnswerDTO,
  type QuestionDetailResponse,
  type QuestionDTO,
} from "@/lib/types";
import { AnswerForm } from "./AnswerForm";
import { AnswerList } from "./AnswerList";
import { Badge } from "./Badge";
import { DeleteConfirm } from "./DeleteConfirm";
import { InlineEditForm } from "./InlineEditForm";
import { PrivacyToggle } from "./PrivacyToggle";
import { ReportButton } from "./ReportButton";
import { usePolling } from "./usePolling";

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
  const [questionState, setQuestionState] = useState<
    "active" | "hidden" | "deleted"
  >("active");
  const [isEditingQuestion, setIsEditingQuestion] = useState(false);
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

  const canEditQuestion =
    question.is_mine &&
    nowMs !== null &&
    !Number.isNaN(Date.parse(question.created_at)) &&
    nowMs - Date.parse(question.created_at) <= QUESTION_EDIT_WINDOW_MS;

  const handleSaveQuestion = async (
    nextText: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      const response = await fetch(`/api/questions/${question.id}`, {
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

      setQuestion(payload);
      setIsEditingQuestion(false);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error. Please try again." };
    }
  };

  const handleDeleteQuestion = async (): Promise<
    { ok: true } | { ok: false; error: string }
  > => {
    try {
      const response = await fetch(`/api/questions/${question.id}`, {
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

      setQuestionState("deleted");
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error. Please try again." };
    }
  };

  const pollQuestionAndAnswers = useCallback(
    async (signal: AbortSignal) => {
      const response = await fetch(`/api/questions/${question.id}`, {
        cache: "no-store",
        signal,
      });

      if (response.status === 404) {
        setQuestionState("hidden");
        return true;
      }

      if (!response.ok) {
        return false;
      }

      const payload = (await response.json().catch(() => null)) as
        | QuestionDetailResponse
        | null;

      if (!payload || !payload.question || !Array.isArray(payload.answers)) {
        return false;
      }

      setQuestion(payload.question);
      setAnswers(payload.answers);
      return true;
    },
    [question.id]
  );

  usePolling(pollQuestionAndAnswers, questionState === "active");

  const handleAnswerCreated = (answer: AnswerDTO) => {
    setAnswers((prev) => [...prev, answer]);
    setQuestion((prev) =>
      prev.answer_count === null
        ? prev
        : { ...prev, answer_count: prev.answer_count + 1 }
    );
  };

  const handleAnswerUpdated = (updated: AnswerDTO) => {
    setAnswers((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleAnswerRemoved = (removedId: string) => {
    setAnswers((prev) => prev.filter((item) => item.id !== removedId));
    setQuestion((prev) =>
      prev.answer_count === null
        ? prev
        : { ...prev, answer_count: Math.max(0, prev.answer_count - 1) }
    );
  };

  if (questionState === "hidden" || questionState === "deleted") {
    return (
      <section className="question-card rounded-xl p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight">
          {questionState === "deleted" ? "Question deleted" : "Question hidden"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
          {questionState === "deleted"
            ? "Your question and all of its answers have been permanently deleted."
            : "This question has been hidden after receiving community reports."}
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

        {isEditingQuestion ? (
          <InlineEditForm
            initialText={question.text}
            maxLength={QUESTION_MAX_LENGTH}
            label="question"
            rows={4}
            onSave={handleSaveQuestion}
            onCancel={() => setIsEditingQuestion(false)}
          />
        ) : (
          <h1 className="whitespace-pre-wrap break-words text-2xl font-semibold leading-[1.5] tracking-[-0.015em] text-[var(--text)] sm:text-[1.7rem]">
            {question.text}
          </h1>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <time dateTime={question.created_at} suppressHydrationWarning>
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
            {question.is_mine && !isEditingQuestion ? (
              <>
                {canEditQuestion ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingQuestion(true)}
                    aria-label="Edit this question"
                    className="inline-flex min-h-8 items-center rounded px-2 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                  >
                    Edit
                  </button>
                ) : null}
                <DeleteConfirm
                  targetType="question"
                  onDelete={handleDeleteQuestion}
                />
              </>
            ) : null}
            <ReportButton
              targetType="question"
              targetId={question.id}
              onHidden={() => setQuestionState("hidden")}
            />
          </div>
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
        onUpdated={handleAnswerUpdated}
        onRemoved={handleAnswerRemoved}
      />

      <AnswerForm questionId={question.id} onCreated={handleAnswerCreated} />
    </div>
  );
}
