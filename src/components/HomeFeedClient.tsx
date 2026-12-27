"use client";

import { useState } from "react";
import type { QuestionDTO, QuestionListResponse } from "@/lib/types";
import { QuestionForm } from "./QuestionForm";
import { QuestionList } from "./QuestionList";

interface HomeFeedClientProps {
  initialQuestions: QuestionDTO[];
  initialNextCursor: string | null;
}

export function HomeFeedClient({
  initialQuestions,
  initialNextCursor,
}: HomeFeedClientProps) {
  const [questions, setQuestions] = useState<QuestionDTO[]>(initialQuestions);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const handleCreated = (question: QuestionDTO) => {
    setQuestions((prev) => [question, ...prev]);
  };

  const handleHidden = (hiddenId: string) => {
    setQuestions((prev) => prev.filter((item) => item.id !== hiddenId));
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

  return (
    <div className="space-y-6">
      <QuestionForm onCreated={handleCreated} />
      <QuestionList
        questions={questions}
        hasMore={nextCursor !== null}
        loadingMore={loadingMore}
        loadMoreError={loadMoreError}
        onLoadMore={() => {
          void handleLoadMore();
        }}
        onHidden={handleHidden}
      />
    </div>
  );
}
