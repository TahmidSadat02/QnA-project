"use client";

import { useId, useRef, useState } from "react";
import { ANSWER_MAX_LENGTH, type AnswerDTO } from "@/lib/types";

interface AnswerFormProps {
  questionId: string;
  onCreated: (answer: AnswerDTO) => void;
}

export function AnswerForm({ questionId, onCreated }: AnswerFormProps) {
  const headingId = useId();
  const fieldId = useId();
  const helperId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const charCount = Array.from(text).length;
  const remaining = ANSWER_MAX_LENGTH - charCount;

  const submitAnswer = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Please write an answer before posting.");
      textareaRef.current?.focus();
      return;
    }

    if (Array.from(trimmed).length > ANSWER_MAX_LENGTH) {
      setError(`Answer must be ${ANSWER_MAX_LENGTH} characters or fewer.`);
      textareaRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/questions/${questionId}/answers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (AnswerDTO & { error?: string })
        | null;

      if (!response.ok || !payload || typeof payload.id !== "string") {
        setError(payload?.error ?? "Could not post your answer.");
        return;
      }

      setText("");
      setNotice("Answer posted.");
      onCreated(payload);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitAnswer();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Ctrl/Cmd+Enter does not interfere with Bangla IME confirmation on Enter.
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      if (!submitting) {
        void submitAnswer();
      }
    }
  };

  const describedBy = error ? `${helperId} ${errorId}` : helperId;

  return (
    <section
      id="answer"
      aria-labelledby={headingId}
      className="scroll-mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 sm:p-5"
    >
      <h2
        id={headingId}
        className="text-sm font-semibold tracking-tight text-[var(--text-muted)]"
      >
        Write an answer
      </h2>
      <form
        onSubmit={handleSubmit}
        aria-labelledby={headingId}
        noValidate
        className="mt-2.5"
      >
        <label htmlFor={fieldId} className="visually-hidden">
          Your answer (maximum {ANSWER_MAX_LENGTH} characters)
        </label>
        <textarea
          ref={textareaRef}
          id={fieldId}
          name="text"
          rows={3}
          maxLength={ANSWER_MAX_LENGTH}
          value={text}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          placeholder="Write your answer anonymously..."
          enterKeyHint="enter"
          onChange={(event) => {
            setText(event.target.value);
            if (error) setError(null);
            if (notice) setNotice(null);
          }}
          onKeyDown={handleKeyDown}
          className="w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 leading-relaxed text-[var(--text)] placeholder:text-[var(--text-muted)]"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span
            id={helperId}
            className={`text-xs ${
              remaining < 30
                ? "text-[var(--danger)]"
                : "text-[var(--text-muted)]"
            }`}
          >
            {charCount}/{ANSWER_MAX_LENGTH}
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {submitting ? "Posting..." : "Post answer"}
          </button>
        </div>

        <div className="mt-2 min-h-4" role="status" aria-live="polite">
          {error ? (
            <p id={errorId} className="text-xs text-[var(--danger)]">
              {error}
            </p>
          ) : notice ? (
            <p className="text-xs text-[var(--text-muted)]">{notice}</p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
