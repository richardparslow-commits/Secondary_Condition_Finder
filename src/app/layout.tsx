import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import "./globals.css";

export const metadata: Metadata = {
  title: "Secondary Condition Finder",
  description:
    "A claim-preparation research aid for exploring possible secondary VA conditions. Not medical or legal advice.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Nonce-based CSP requires request-time rendering so Next.js can apply the
  // per-request nonce to framework and page scripts.
  await connection();

  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <div className="app-shell" id="main-content" tabIndex={-1}>
          {children}
        </div>
        <footer className="app-footer border-t border-slate-200 bg-white">
          <nav aria-label="Site legal links" className="mx-auto flex max-w-4xl flex-wrap gap-4 px-4 py-6 text-sm">
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms of Use</Link>
            <Link href="/about">About</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
