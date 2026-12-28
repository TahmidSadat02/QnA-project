import type { Metadata } from "next";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shudhai",
  description: "Anonymous public Q&A. Ask freely, answer openly or privately.",
};

const COLOR_SCHEME_INIT_SCRIPT = `(function(){try{var v=localStorage.getItem("color-scheme");if(v==="light"||v==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute("content",v);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }}
        />
      </head>
      <body className="flex min-h-dvh flex-col">
        <Header />
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
        <footer className="mx-auto w-full max-w-2xl space-y-1 px-4 pb-8 pt-4 text-xs leading-relaxed text-[var(--text-muted)] sm:px-6">
          <p>Fully anonymous. No accounts, no profiles.</p>
          <p>
            Your posts are linked to this browser. If you clear cookies or
            switch devices, you can no longer edit or delete them.
          </p>
        </footer>
      </body>
    </html>
  );
}
