"use client";

import { useState } from "react";
import { formatRelativeTime } from "@/lib/format";
import { ANSWER_MAX_LENGTH, type AnswerDTO } from "@/lib/types";
import { Badge } from "./Badge";
import { DeleteConfirm } from "./DeleteConfirm";
import { InlineEditForm } from "./InlineEditForm";
import { ReportButton } from "./ReportButton";

interface AnswerListProps {
  answers: AnswerDTO[];
  answersPrivate: boolean;
  isAsker: boolean;
  onUpdated: (answer: AnswerDTO) => void;
  onRemoved: (id: string) => void;
}

export function AnswerList({
  answers,
  answersPrivate,
  isAsker,
  onUpdated,
  onRemoved,
}: AnswerListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const showTotalCount = !answersPrivate || isAsker;

  const handleSaveEdit = async (
    answerId: string,
    nextText: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      const response = await fetch(`/api/answers/${answerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: nextText }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (AnswerDTO & { error?: string })
        | null;

      if (!response.ok || !payload || typeof payload.id !== "string") {
        return {
          ok: false,
          error: payload?.error ?? "Could not update answer.",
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
    answerId: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      const response = await fetch(`/api/answers/${answerId}`, {
        method: "DELETE",
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        return {
          ok: false,
          error: payload?.error ?? "Could not delete answer.",
        };
      }

      onRemoved(answerId);
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error. Please try again." };
    }
  };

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
          {answers.map((answer) => {
            const isEditing = editingId === answer.id;

            return (
              <li key={answer.id}>
                <article className="border-l-2 border-[var(--answer-line)] py-0.5 pl-4 sm:pl-5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                    <span className="font-medium">Anonymous</span>
                    {answer.is_mine ? <Badge>Your answer</Badge> : null}
                    <span aria-hidden="true">·</span>
                    <time
                      dateTime={answer.created_at}
                      suppressHydrationWarning
                    >
                      {formatRelativeTime(answer.created_at)}
                    </time>
                    {answer.edited_at ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span title="Edited">edited</span>
                      </>
                    ) : null}
                  </div>

                  {isEditing ? (
                    <div className="mt-2.5">
                      <InlineEditForm
                        initialText={answer.text}
                        maxLength={ANSWER_MAX_LENGTH}
                        label="answer"
                        onSave={(nextText) =>
                          handleSaveEdit(answer.id, nextText)
                        }
                        onCancel={() => setEditingId(null)}
                      />
                    </div>
                  ) : (
                    <p className="mt-2 whitespace-pre-wrap break-words text-[0.95rem] font-normal leading-relaxed text-[var(--text)]">
                      {answer.text}
                    </p>
                  )}

                  <div className="mt-2 -ml-2 flex flex-wrap items-center gap-1">
                    {answer.is_mine && !isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditingId(answer.id)}
                          aria-label="Edit this answer"
                          className="inline-flex min-h-8 items-center rounded px-2 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                        >
                          Edit
                        </button>
                        <DeleteConfirm
                          targetType="answer"
                          onDelete={() => handleDelete(answer.id)}
                        />
                      </>
                    ) : null}
                    <ReportButton
                      targetType="answer"
                      targetId={answer.id}
                      onHidden={() => onRemoved(answer.id)}
                    />
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
