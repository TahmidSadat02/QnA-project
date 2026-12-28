"use client";

import { useEffect, useId, useRef, useState } from "react";

interface InlineEditFormProps {
  initialText: string;
  maxLength: number;
  label: "question" | "answer";
  rows?: number;
  onSave: (
    nextText: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onCancel: () => void;
}

export function InlineEditForm({
  initialText,
  maxLength,
  label,
  rows = 3,
  onSave,
  onCancel,
}: InlineEditFormProps) {
  const fieldId = useId();
  const helperId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [text, setText] = useState(initialText);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const charCount = Array.from(text).length;
  const remaining = maxLength - charCount;

  const handleSave = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError(`Please enter a ${label}.`);
      textareaRef.current?.focus();
      return;
    }

    if (Array.from(trimmed).length > maxLength) {
      setError(
        `${label[0].toUpperCase()}${label.slice(1)} must be ${maxLength} characters or fewer.`
      );
      textareaRef.current?.focus();
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const result = await onSave(trimmed);
      if (!result.ok) {
        setError(result.error);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSave();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!saving) onCancel();
      return;
    }
    // Ctrl/Cmd+Enter avoids interfering with Bangla IME confirmation on Enter.
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      if (!saving) void handleSave();
    }
  };

  const describedBy = error ? `${helperId} ${errorId}` : helperId;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
      <label htmlFor={fieldId} className="visually-hidden">
        Edit your {label} (maximum {maxLength} characters)
      </label>
      <textarea
        ref={textareaRef}
        id={fieldId}
        rows={rows}
        maxLength={maxLength}
        value={text}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        enterKeyHint="enter"
        onChange={(event) => {
          setText(event.target.value);
          if (error) setError(null);
        }}
        onKeyDown={handleKeyDown}
        className="w-full resize-y rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-[0.95rem] leading-relaxed text-[var(--text)]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          id={helperId}
          className={`text-xs ${
            remaining < 25 ? "text-[var(--danger)]" : "text-[var(--text-muted)]"
          }`}
        >
          {charCount}/{maxLength}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="inline-flex min-h-8 items-center rounded px-2.5 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)] disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-8 items-center rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {error ? (
        <p id={errorId} className="text-xs text-[var(--danger)]" role="status">
          {error}
        </p>
      ) : null}
    </form>
  );
}
