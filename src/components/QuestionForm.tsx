"use client";

import { useId, useRef, useState } from "react";
import { QUESTION_MAX_LENGTH, type QuestionDTO } from "@/lib/types";

interface QuestionFormProps {
  onCreated: (question: QuestionDTO) => void;
}

export function QuestionForm({ onCreated }: QuestionFormProps) {
  const headingId = useId();
  const fieldId = useId();
  const helperId = useId();
  const privacyNoteId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const charCount = Array.from(text).length;
  const remaining = QUESTION_MAX_LENGTH - charCount;

  const submitQuestion = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Please write a question before posting.");
      textareaRef.current?.focus();
      return;
    }

    if (Array.from(trimmed).length > QUESTION_MAX_LENGTH) {
      setError(`Question must be ${QUESTION_MAX_LENGTH} characters or fewer.`);
      textareaRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (QuestionDTO & { error?: string })
        | null;

      if (!response.ok || !payload || typeof payload.id !== "string") {
        setError(payload?.error ?? "Could not post your question.");
        return;
      }

      setText("");
      setNotice("Question posted.");
      onCreated(payload);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitQuestion();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Ctrl/Cmd+Enter does not interfere with Bangla IME confirmation on Enter.
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      if (!submitting) {
        void submitQuestion();
      }
    }
  };

  const describedBy = error
    ? `${helperId} ${privacyNoteId} ${errorId}`
    : `${helperId} ${privacyNoteId}`;

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 sm:p-5"
    >
      <h1
        id={headingId}
        className="text-sm font-semibold tracking-tight text-[var(--text-muted)]"
      >
        Ask anonymously
      </h1>
      <form
        onSubmit={handleSubmit}
        aria-labelledby={headingId}
        noValidate
        className="mt-2.5"
      >
        <label htmlFor={fieldId} className="visually-hidden">
          Your question (maximum {QUESTION_MAX_LENGTH} characters)
        </label>
        <textarea
          ref={textareaRef}
          id={fieldId}
          name="text"
          rows={3}
          maxLength={QUESTION_MAX_LENGTH}
          value={text}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          placeholder="Ask anything anonymously..."
          enterKeyHint="enter"
          onChange={(event) => {
            setText(event.target.value);
            if (error) setError(null);
            if (notice) setNotice(null);
          }}
          onKeyDown={handleKeyDown}
          className="w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 leading-relaxed text-[var(--text)] placeholder:text-[var(--text-muted)]"
        />

        <p
          id={privacyNoteId}
          className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]"
        >
          Your posts are linked to this browser. If you clear cookies or switch
          devices, you can no longer edit or delete them.
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span
            id={helperId}
            className={`text-xs ${
              remaining < 20
                ? "text-[var(--danger)]"
                : "text-[var(--text-muted)]"
            }`}
          >
            {charCount}/{QUESTION_MAX_LENGTH}
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {submitting ? "Posting..." : "Post question"}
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
