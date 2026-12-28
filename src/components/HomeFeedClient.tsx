"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  QuestionDTO,
  QuestionListResponse,
  QuestionPollResponse,
} from "@/lib/types";
import { QuestionForm } from "./QuestionForm";
import { QuestionList } from "./QuestionList";
import { usePolling } from "./usePolling";

interface HomeFeedClientProps {
  initialQuestions: QuestionDTO[];
  initialNextCursor: string | null;
}

export function HomeFeedClient({
  initialQuestions,
  initialNextCursor,
}: HomeFeedClientProps) {
  const [questions, setQuestions] = useState<QuestionDTO[]>(initialQuestions);
  const [pendingQuestions, setPendingQuestions] = useState<QuestionDTO[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const questionsRef = useRef(questions);
  const pendingRef = useRef(pendingQuestions);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    pendingRef.current = pendingQuestions;
  }, [pendingQuestions]);

  const pollForNewQuestions = useCallback(async (signal: AbortSignal) => {
    const newest = pendingRef.current[0] ?? questionsRef.current[0] ?? null;
    const params = new URLSearchParams();
    if (newest) {
      params.set("after_created_at", newest.created_at);
      params.set("after_id", newest.id);
    }

    const queryString = params.toString();
    const url = queryString
      ? `/api/questions/poll?${queryString}`
      : "/api/questions/poll";

    const response = await fetch(url, {
      cache: "no-store",
      signal,
    });

    if (!response.ok) {
      return false;
    }

    const payload = (await response.json().catch(() => null)) as
      | QuestionPollResponse
      | null;

    if (!payload || !Array.isArray(payload.questions)) {
      return false;
    }

    if (payload.questions.length > 0) {
      const knownIds = new Set([
        ...questionsRef.current.map((q) => q.id),
        ...pendingRef.current.map((q) => q.id),
      ]);
      const fresh = payload.questions.filter((q) => !knownIds.has(q.id));
      if (fresh.length > 0) {
        setPendingQuestions((prev) => {
          const prevIds = new Set(prev.map((q) => q.id));
          const unique = fresh.filter((q) => !prevIds.has(q.id));
          return unique.length > 0 ? [...unique, ...prev] : prev;
        });
      }
    }

    return true;
  }, []);

  usePolling(pollForNewQuestions, true);

  const handleCreated = (question: QuestionDTO) => {
    setQuestions((prev) => [question, ...prev]);
    setPendingQuestions((prev) => prev.filter((item) => item.id !== question.id));
  };

  const handleUpdated = (updated: QuestionDTO) => {
    setQuestions((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleRemoved = (removedId: string) => {
    setQuestions((prev) => prev.filter((item) => item.id !== removedId));
    setPendingQuestions((prev) => prev.filter((item) => item.id !== removedId));
  };

  const handleShowNewQuestions = () => {
    if (pendingQuestions.length === 0) return;

    setQuestions((prev) => {
      const existingIds = new Set(prev.map((item) => item.id));
      const uniquePending = pendingQuestions.filter(
        (item) => !existingIds.has(item.id)
      );
      return [...uniquePending, ...prev];
    });
    setPendingQuestions([]);

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;

    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const params = new URLSearchParams({ cursor: nextCursor });
      const response = await fetch(`/api/questions?${params.toString()}`, {
        cache: "no-store",
      });

      const payload = (await response.json().catch(() => null)) as
        | (QuestionListResponse & { error?: string })
        | null;

      if (!response.ok || !payload || !Array.isArray(payload.questions)) {
        setLoadMoreError(payload?.error ?? "Could not load more questions.");
        return;
      }

      setQuestions((prev) => {
        const seen = new Set(prev.map((q) => q.id));
        const uniqueNew = payload.questions.filter((q) => !seen.has(q.id));
        return [...prev, ...uniqueNew];
      });
      setNextCursor(payload.next_cursor);
    } catch {
      setLoadMoreError("Network error. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const pendingCount = pendingQuestions.length;

  return (
    <div className="space-y-8">
      <QuestionForm onCreated={handleCreated} />

      {pendingCount > 0 ? (
        <div className="flex justify-center" role="status" aria-live="polite">
          <button
            type="button"
            onClick={handleShowNewQuestions}
            className="inline-flex min-h-9 items-center rounded-full bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            {pendingCount === 1
              ? "1 new question"
              : `${pendingCount} new questions`}
          </button>
        </div>
      ) : null}

      <QuestionList
        questions={questions}
        hasMore={nextCursor !== null}
        loadingMore={loadingMore}
        loadMoreError={loadMoreError}
        onLoadMore={() => {
          void handleLoadMore();
        }}
        onUpdated={handleUpdated}
        onRemoved={handleRemoved}
      />
    </div>
  );
}
