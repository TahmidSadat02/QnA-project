interface BadgeProps {
  children: React.ReactNode;
}

/** Small neutral status badge (does not use the accent color). */
export function Badge({ children }: BadgeProps) {
  return (
    <span className="inline-flex items-center rounded-full border border-[var(--badge-border)] bg-[var(--badge-bg)] px-2 py-0.5 text-[11px] font-medium leading-none tracking-wide text-[var(--badge-text)]">
      {children}
    </span>
  );
}
