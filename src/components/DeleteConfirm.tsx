"use client";

import { useState } from "react";

interface DeleteConfirmProps {
  targetType: "question" | "answer";
  onDelete: () => Promise<{ ok: true } | { ok: false; error: string }>;
}

export function DeleteConfirm({ targetType, onDelete }: DeleteConfirmProps) {
  const [phase, setPhase] = useState<"idle" | "confirm" | "deleting">("idle");
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setPhase("deleting");
    setError(null);

    const result = await onDelete();
    if (!result.ok) {
      setError(result.error);
      setPhase("confirm");
    }
  };

  if (phase === "confirm" || phase === "deleting") {
    return (
      <span className="inline-flex flex-wrap items-center gap-2 text-xs">
        <span className="text-[var(--danger)]">
          {targetType === "question"
            ? "Delete this question and all its answers?"
            : "Delete this answer?"}
        </span>
        <button
          type="button"
          onClick={() => {
            void handleConfirm();
          }}
          disabled={phase === "deleting"}
          className="inline-flex min-h-8 items-center rounded border border-[var(--danger)] px-2 text-[var(--danger)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-60"
        >
          {phase === "deleting" ? "Deleting..." : "Confirm delete"}
        </button>
        <button
          type="button"
          onClick={() => {
            setPhase("idle");
            setError(null);
          }}
          disabled={phase === "deleting"}
          className="inline-flex min-h-8 items-center rounded px-2 text-[var(--text-muted)] transition-colors hover:text-[var(--text)] disabled:opacity-60"
        >
          Cancel
        </button>
        {error ? (
          <span className="text-[var(--danger)]" role="status">
            {error}
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setError(null);
        setPhase("confirm");
      }}
      aria-label={`Delete this ${targetType}`}
      className="inline-flex min-h-8 items-center rounded px-2 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--danger)]"
    >
      Delete
    </button>
  );
}
