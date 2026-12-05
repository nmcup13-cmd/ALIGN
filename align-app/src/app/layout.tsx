import type { Metadata } from "next";
import { Plus_Jakarta_Sans, IBM_Plex_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

// Thai: TH Sarabun New (Bold for medium/semibold/bold). Latin: Plus Jakarta Sans.
const sarabun = localFont({
  variable: "--font-sarabun",
  src: [
    { path: "./fonts/THSarabunNew-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/THSarabunNew-Bold.ttf", weight: "500", style: "normal" },
    { path: "./fonts/THSarabunNew-Bold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/THSarabunNew-Bold.ttf", weight: "700", style: "normal" },
  ],
});

const latin = Plus_Jakarta_Sans({
  variable: "--font-latin",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "ALIGN",
  description: "ระบบติดตามความสอดคล้อง CLO/PLO",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      className={`${sarabun.variable} ${latin.variable} ${plexMono.variable} h-full antialiased`}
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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/nmc-logo.jpg" alt="New Media Communication" className="h-9 w-auto" />
          <span className="text-body font-semibold text-text-primary">ALIGN</span>
          <span className="hidden text-caption text-text-secondary sm:inline">สาขา New Media Communication</span>
        </header>
        <div className="relative z-10 flex flex-1 flex-col">{children}</div>
      </body>
    </html>
  );
}
