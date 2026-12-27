"use client";

import { useState } from "react";
import type { ReportResponse, ReportTargetType } from "@/lib/types";

interface ReportButtonProps {
  targetType: ReportTargetType;
  targetId: string;
  onHidden?: () => void;
}

export function ReportButton({
  targetType,
  targetId,
  onHidden,
}: ReportButtonProps) {
  const [phase, setPhase] = useState<"idle" | "confirm" | "submitting" | "done">(
    "idle"
  );
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setPhase("submitting");
    setError(null);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_type: targetType,
          target_id: targetId,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (ReportResponse & { error?: string })
        | null;

      if (!response.ok) {
        if (response.status === 404) {
          setPhase("done");
          onHidden?.();
          return;
        }
        setError(payload?.error ?? "Could not submit report.");
        setPhase("confirm");
        return;
      }

      setPhase("done");
      if (payload?.hidden) {
        onHidden?.();
      }
    } catch {
      setError("Network error. Please try again.");
      setPhase("confirm");
    }
  };

  if (phase === "done") {
    return (
      <span className="text-xs text-[var(--text-muted)]" role="status">
        Reported
      </span>
    );
  }

  if (phase === "confirm" || phase === "submitting") {
    return (
      <span className="inline-flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={phase === "submitting"}
          className="inline-flex min-h-8 items-center rounded border border-[var(--danger)] px-2 text-[var(--danger)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-60"
        >
          {phase === "submitting" ? "Reporting..." : "Confirm report"}
        </button>
        <button
          type="button"
          onClick={() => {
            setPhase("idle");
            setError(null);
          }}
          disabled={phase === "submitting"}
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
      aria-label={`Report this ${targetType}`}
      className="inline-flex min-h-8 items-center rounded px-2 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
    >
      Report
    </button>
  );
}
