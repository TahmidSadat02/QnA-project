import type { Metadata } from "next";
import { Hind_Siliguri, Inter } from "next/font/google";
import { Header } from "@/components/Header";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Enigma QnA",
  description: "Anonymous public Q&A. Ask freely, answer openly or privately.",
  openGraph: {
    title: "Enigma QnA",
    description: "Anonymous public Q&A. Ask freely, answer openly or privately.",
    type: "website",
    siteName: "Enigma QnA",
  },
  twitter: {
    card: "summary",
    title: "Enigma QnA",
    description: "Anonymous public Q&A. Ask freely, answer openly or privately.",
  },
};

const COLOR_SCHEME_INIT_SCRIPT = `(function(){try{var v=localStorage.getItem("color-scheme");if(v==="light"||v==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute("content",v);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${hindSiliguri.variable}`}>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }}
        />
      </head>
      <body className="flex min-h-dvh flex-col font-sans">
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
