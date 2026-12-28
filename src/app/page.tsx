import { Suspense } from "react";
import { HomeFeedClient } from "@/components/HomeFeedClient";
import { SetupNotice } from "@/components/SetupNotice";
import { SplashScreen } from "@/components/SplashScreen";
import { getOptionalViewerHashFromCookies } from "@/lib/identity";
import { listQuestions } from "@/lib/queries";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { DEFAULT_FEED_LIMIT } from "@/lib/types";

function FeedSkeleton() {
  return (
    <div
      className="min-h-[60vh] space-y-8"
      aria-busy="true"
      aria-label="Loading feed"
    >
      <div className="h-[212px] rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 sm:p-5" />
      <div className="space-y-4">
        <div className="h-3.5 w-32 rounded bg-[var(--surface-muted)]" />
        <div className="space-y-5">
          <div className="h-40 rounded-xl border border-[var(--border)] bg-[var(--surface)]" />
          <div className="h-40 rounded-xl border border-[var(--border)] bg-[var(--surface)]" />
          <div className="h-40 rounded-xl border border-[var(--border)] bg-[var(--surface)]" />
        </div>
      </div>
    </div>
  );
}

async function FeedLoader() {
  // Read cookies first so Cache Components always renders this boundary per request.
  const viewerHash = await getOptionalViewerHashFromCookies();

  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  let data = null;
  try {
    data = await listQuestions(viewerHash, {
      limit: DEFAULT_FEED_LIMIT,
      cursor: null,
    });
  } catch (error) {
    console.error("[Enigma QnA] Failed to load home feed:", error);
    return (
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <h1 className="text-base font-semibold tracking-tight">
          Could not load questions
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
          Check that your Supabase credentials in <code>.env.local</code> are
          correct and that <code>supabase/schema.sql</code> has been applied.
        </p>
      </section>
    );
  }

  return (
    <HomeFeedClient
      initialQuestions={data.questions}
      initialNextCursor={data.next_cursor}
    />
  );
}

export default function HomePage() {
  return (
    <>
      <SplashScreen />
      <div className="mb-6 space-y-1">
        <p className="text-sm font-medium text-[var(--text)]">
          Ask or answer any question. Fully anonymous.
        </p>
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          Post a question, anyone can answer, and you can make the answers
          private.
        </p>
      </div>
      <Suspense fallback={<FeedSkeleton />}>
        <FeedLoader />
      </Suspense>
    </>
  );
}
