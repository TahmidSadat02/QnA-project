"use client";

import { useId, useState } from "react";
import type { QuestionDTO } from "@/lib/types";

interface PrivacyToggleProps {
  questionId: string;
  answersPrivate: boolean;
  onUpdated: (question: QuestionDTO) => void;
}

export function PrivacyToggle({
  questionId,
  answersPrivate,
  onUpdated,
}: PrivacyToggleProps) {
  const inputId = useId();
  const descriptionId = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = async (nextValue: boolean) => {
    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/questions/${questionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers_private: nextValue }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (QuestionDTO & { error?: string })
        | null;

      if (!response.ok || !payload || typeof payload.answers_private !== "boolean") {
        setError(payload?.error ?? "Could not update privacy setting.");
        return;
      }

      onUpdated(payload);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5">
      <label
        htmlFor={inputId}
        className="flex cursor-pointer items-center justify-between gap-4"
      >
        <span className="text-sm font-medium text-[var(--text)]">
          Make answers private
        </span>
        <span className="relative inline-flex items-center">
          <input
            id={inputId}
            type="checkbox"
            role="switch"
            className="switch-input visually-hidden"
            checked={answersPrivate}
            disabled={saving}
            aria-describedby={descriptionId}
            onChange={(event) => handleChange(event.target.checked)}
            {...({ switch: "" } as Record<string, string>)}
          />
          <span className="switch-track" aria-hidden="true" />
        </span>
      </label>
      <p
        id={descriptionId}
        className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]"
      >
        {answersPrivate
          ? "On: only you can see all answers. Each answerer can still see their own."
          : "Off: anyone can see the answers on this question."}
      </p>
      {error ? (
        <p className="mt-2 text-xs text-[var(--danger)]" role="status">
          {error}
        </p>
      ) : null}
    </div>
  );
}
