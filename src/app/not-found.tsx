import Link from "next/link";

export default function NotFound() {
  return (
    <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
      <h1 className="text-lg font-semibold tracking-tight">
        Question not found
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
        This question does not exist or has been hidden after community reports.
      </p>
      <Link
        href="/"
        className="mt-5 inline-flex min-h-11 items-center rounded-md border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)]"
      >
        Back to feed
      </Link>
    </section>
  );
}
