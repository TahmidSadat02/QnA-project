export function SetupNotice() {
  return (
    <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
      <h1 className="text-base font-semibold tracking-tight">
        Supabase setup required
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
        Add your Supabase credentials to <code>.env.local</code> and run{" "}
        <code>supabase/schema.sql</code> in your Supabase SQL Editor, then
        restart the dev server.
      </p>
      <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--text-muted)]">
        <li>Copy <code>.env.example</code> to <code>.env.local</code>.</li>
        <li>
          Set <code>SUPABASE_URL</code> and{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code>.
        </li>
        <li>
          Run <code>supabase/schema.sql</code> in the Supabase SQL Editor.
        </li>
      </ol>
    </section>
  );
}
