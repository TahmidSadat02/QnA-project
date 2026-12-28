import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { QuestionPageClient } from "@/components/QuestionPageClient";
import { SetupNotice } from "@/components/SetupNotice";
import { getOptionalViewerHashFromCookies } from "@/lib/identity";
import { getQuestionWithVisibleAnswers } from "@/lib/queries";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/validation";

export const metadata: Metadata = {
  title: "Question | Enigma QnA",
};

interface QuestionPageProps {
  params: Promise<{ id: string }>;
}

function QuestionSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading question">
      <div className="h-5 w-24 rounded bg-[var(--surface-muted)]" />
      <div className="h-44 rounded-xl border border-[var(--border)] bg-[var(--surface)]" />
      <div className="ml-2 space-y-5 sm:ml-4">
        <div className="h-20 border-l-2 border-[var(--answer-line)] pl-4" />
        <div className="h-20 border-l-2 border-[var(--answer-line)] pl-4" />
      </div>
      <div className="h-40 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]" />
    </div>
  );
}

async function QuestionLoader({ params }: QuestionPageProps) {
  const { id } = await params;
  // Read cookies first so Cache Components always renders this boundary per request.
  const viewerHash = await getOptionalViewerHashFromCookies();

  if (!isValidUuid(id)) {
    notFound();
  }

  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  let data = null;
  try {
    data = await getQuestionWithVisibleAnswers(id, viewerHash);
  } catch (error) {
    console.error("[Enigma QnA] Failed to load question:", error);
    return (
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <h1 className="text-base font-semibold tracking-tight">
          Could not load question
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
          Check that your Supabase credentials in <code>.env.local</code> are
          correct and that <code>supabase/schema.sql</code> has been applied.
        </p>
      </section>
    );
  }

  if (!data) {
    notFound();
  }

  return (
    <QuestionPageClient
      initialQuestion={data.question}
      initialAnswers={data.answers}
    />
  );
}

export default function QuestionPage({ params }: QuestionPageProps) {
  return (
    <Suspense fallback={<QuestionSkeleton />}>
      <QuestionLoader params={params} />
    </Suspense>
  );
}
