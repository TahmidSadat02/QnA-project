import Link from "next/link";

export default function NotFound() {
  return (
    <section className="question-card rounded-xl p-6 sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">Question not found</h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
        This question does not exist or has been hidden after community reports.
      </p>
      <Link
        href="/"
        className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
      >
        Back to feed
      </Link>
    </section>
  );
}
