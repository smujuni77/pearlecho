import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";

import { Brand, BrandMark } from "@/components/brand";
import Navbar from "@/components/navbar";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PearlEcho — The Living Memory of Uganda",
  description:
    "So the stories don't disappear. An AI-powered living archive for Ugandan oral culture.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f2e9" },
    { media: "(prefers-color-scheme: dark)", color: "#12100d" },
  ],
};

const themeScript = `(function(){try{var k="pearlecho-theme";var s=localStorage.getItem(k);var d=s==="dark"||(!s&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <a
          href="#main-content"
          className="sr-only z-[60] rounded-lg bg-brand px-4 py-2 font-semibold text-brand-contrast focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <AuthProvider>
          <Navbar />
          <main id="main-content" className="flex-1">
            {children}
          </main>
        </AuthProvider>

        <footer className="mt-20 border-t border-line bg-surface">
          <div className="container-page grid gap-10 py-12 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
            <div className="max-w-sm">
              <Brand subtitle={false} />
              <p className="mt-4 text-sm leading-relaxed text-muted">
                A living archive of Ugandan oral culture — preserving original recordings,
                community consent and provenance so the next generation can still hear them.
              </p>
              <p className="mt-4 font-serif text-sm italic text-muted-soft">
                &ldquo;No generation should be the last generation to remember a story.&rdquo;
              </p>
            </div>

            <FooterColumn title="Explore">
              <FooterLink href="/archive">Browse the archive</FooterLink>
              <FooterLink href="/record">Record a story</FooterLink>
              <FooterLink href="/ai">Ask PearlEcho</FooterLink>
            </FooterColumn>

            <FooterColumn title="Participate">
              <FooterLink href="/review">Review circle</FooterLink>
              <FooterLink href="/account">Your account</FooterLink>
              <FooterLink href="/register">Join PearlEcho</FooterLink>
            </FooterColumn>

            <FooterColumn title="Legal">
              <FooterLink href="/terms">Terms of Service</FooterLink>
              <FooterLink href="/privacy">Privacy Policy</FooterLink>
              <a href="mailto:admin@pearlecho.org" className="text-sm text-muted transition hover:text-brand-dark">
                Contact the administrator
              </a>
            </FooterColumn>
          </div>

          <div className="border-t border-line">
            <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted-soft sm:flex-row">
              <p className="flex items-center gap-2">
                <BrandMark className="h-6 w-6 rounded-lg [&_svg]:h-3.5 [&_svg]:w-3.5" />
                PearlEcho — The Living Memory of Uganda
              </p>
              <p>Cultural material remains owned by the communities that contributed it.</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-dark">{title}</h2>
      <div className="mt-4 flex flex-col gap-2.5">{children}</div>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-sm text-muted transition hover:text-brand-dark">
      {children}
    </Link>
  );
}
