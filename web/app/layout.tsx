import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { GithubLogoIcon } from "@phosphor-icons/react/dist/ssr";
import { REPO, SITE, src } from "./format";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const description =
  "Where AI pays off in a bank: a data story from fifteen 10-Ks, a business case you can change, and a search that shows its sources.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Prime: AI value diagnostic for banks", template: "%s | Prime" },
  description,
  openGraph: { title: "Prime: AI value diagnostic for banks", description, type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-scroll-behavior: page changes jump to the top; only in-page links scroll smoothly.
    <html lang="en" data-scroll-behavior="smooth" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="min-h-[100dvh] font-sans">
        <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
          <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-8" aria-label="Main">
            <Link href="/" className="font-semibold tracking-tight">Prime</Link>
            <div className="flex items-center gap-5 text-sm text-muted md:gap-7">
              <Link href="/#diagnostic" className="hidden hover:text-fg md:inline">Diagnostic</Link>
              <Link href="/#explorer" className="hidden hover:text-fg md:inline">Model</Link>
              <Link href="/#search" className="hover:text-fg">Search</Link>
              <Link href="/build" className="hover:text-fg">How it was built</Link>
              <a href={REPO} aria-label="View on GitHub" className="hover:text-fg">
                <GithubLogoIcon size={20} aria-hidden />
              </a>
            </div>
          </nav>
        </header>
        {children}
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 text-sm text-muted md:flex-row md:justify-between md:px-8">
            <p>Sample Bank is fictional; its figures are illustrative. Bank figures come from public 10-K filings.</p>
            <div className="flex gap-6">
              <Link href="/build" className="hover:text-fg">How it was built</Link>
              <a href={src("docs/method.md")} className="hover:text-fg">Method</a>
              <a href={REPO} className="hover:text-fg">GitHub</a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
