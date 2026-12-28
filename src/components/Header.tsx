import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  return (
    <header className="border-b border-[var(--border)] bg-[var(--surface-subtle)]">
      <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-base font-semibold tracking-tight text-[var(--text)] transition-colors hover:text-[var(--accent)]"
        >
          Enigma QnA
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
