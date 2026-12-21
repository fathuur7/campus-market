import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Hedvig_Letters_Serif } from "next/font/google";
import { MotionShell } from "@/components/layout/MotionShell";
import { TopNavBar } from "@/components/layout/TopNavBar";
import "./globals.css";

const hedvig = Hedvig_Letters_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-hedvig",
  display: "swap",
});

const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-geist",
  display: "swap",
});

const THEME_INIT_SCRIPT =
  '(function(){try{if(localStorage.getItem("campus-market-theme")==="dark"){document.documentElement.dataset.theme="dark";}}catch(e){}})();';

export const metadata: Metadata = {
  title: "Campus Market",
  description:
    "Local student classifieds for bikes, electronics, books, and everyday campus gear.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${hedvig.variable} ${geist.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <a href="#main-content" className="mkt-skip">
          Skip to content
        </a>
        <MotionShell>
          <TopNavBar />
          <main id="main-content" className="mkt-page">
            <div className="container">{children}</div>
          </main>
          <footer className="mkt-footer border-t border-rule bg-paper-hi">
            <div className="container flex flex-wrap items-center justify-between gap-3 py-6 text-xs text-muted">
              <p>Campus Market student classifieds</p>
              <p>Meet in public campus areas and inspect items in person.</p>
            </div>
          </footer>
        </MotionShell>
      </body>
    </html>
  );
}
