import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const description =
  "Where AI pays off in a bank: a maturity diagnostic, a ranked business case and a search over bank 10-Ks that shows its sources.";

export const metadata: Metadata = {
  title: "Prime: AI value diagnostic for banks",
  description,
  openGraph: { title: "Prime: AI value diagnostic for banks", description, type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="min-h-[100dvh] font-sans">{children}</body>
    </html>
  );
}
