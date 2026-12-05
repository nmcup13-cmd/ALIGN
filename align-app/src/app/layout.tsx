import type { Metadata } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import "./globals.css";

// One family for Thai + English: IBM Plex Sans Thai Looped (supplied files). Thai and Latin
// glyphs share the same metrics, so mixed text stays the same visual size.
const plex = localFont({
  variable: "--font-plex",
  src: [
    { path: "./fonts/IBMPlexSansThaiLooped-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSansThaiLooped-Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/IBMPlexSansThaiLooped-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/IBMPlexSansThaiLooped-Bold.ttf", weight: "700", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: "ALIGN",
  description: "ระบบติดตามความสอดคล้อง CLO/PLO",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      className={`${plex.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans text-body bg-bg-base text-text-primary">
        {/* Faint NMC bird watermark, bottom-left (decorative) */}
        <div
          aria-hidden
          className="pointer-events-none fixed bottom-0 left-0 -z-0 h-[70vh] w-[70vw] bg-contain bg-bottom-left bg-no-repeat opacity-[0.12]"
          style={{
            backgroundImage: "url(/nmc-logo-bird.png)",
            WebkitMaskImage: "linear-gradient(to top right, black 30%, transparent 85%)",
            maskImage: "linear-gradient(to top right, black 30%, transparent 85%)",
          }}
        />
        <header className="relative z-10 flex items-center gap-3 border-b border-border-default bg-bg-surface/90 px-4 py-2 backdrop-blur">
          {/* "/" shows the hero when signed out and redirects to /dashboard when signed in */}
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nmc-logo.jpg" alt="New Media Communication" className="h-9 w-auto" />
            <span className="text-body font-semibold text-text-primary">ALIGN</span>
          </Link>
          <span className="hidden text-caption text-text-secondary sm:inline">สาขา New Media Communication</span>
        </header>
        <div className="relative z-10 flex flex-1 flex-col">{children}</div>
      </body>
    </html>
  );
}
