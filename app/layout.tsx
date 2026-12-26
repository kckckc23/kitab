import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import {
  Anek_Bangla,
  Anek_Devanagari,
  Anek_Gujarati,
  Anek_Gurmukhi,
  Anek_Kannada,
  Anek_Latin,
  Anek_Malayalam,
  Anek_Odia,
  Anek_Tamil,
  Anek_Telugu,
  Literata,
  Noto_Naskh_Arabic,
  Noto_Nastaliq_Urdu,
  Noto_Sans_Meetei_Mayek,
  Noto_Sans_Ol_Chiki,
} from "next/font/google";
import { LocaleProvider } from "@/components/LocaleProvider";
import "./globals.css";

// The book's voice.
const print = Literata({ subsets: ["latin"], axes: ["opsz"], variable: "--font-print", display: "swap" });

// The reader's voice. Anek is one design drawn across ten scripts, so every language
// looks like the same pen. Only Latin preloads; browsers fetch the rest when used.
const latin = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--anek-latin", display: "swap", adjustFontFallback: false });
const devanagari = Anek_Devanagari({ subsets: ["devanagari"], axes: ["wdth"], variable: "--anek-devanagari", display: "swap", preload: false, adjustFontFallback: false });
const bangla = Anek_Bangla({ subsets: ["bengali"], axes: ["wdth"], variable: "--anek-bangla", display: "swap", preload: false, adjustFontFallback: false });
const tamil = Anek_Tamil({ subsets: ["tamil"], axes: ["wdth"], variable: "--anek-tamil", display: "swap", preload: false, adjustFontFallback: false });
const telugu = Anek_Telugu({ subsets: ["telugu"], axes: ["wdth"], variable: "--anek-telugu", display: "swap", preload: false, adjustFontFallback: false });
const kannada = Anek_Kannada({ subsets: ["kannada"], axes: ["wdth"], variable: "--anek-kannada", display: "swap", preload: false, adjustFontFallback: false });
const malayalam = Anek_Malayalam({ subsets: ["malayalam"], axes: ["wdth"], variable: "--anek-malayalam", display: "swap", preload: false, adjustFontFallback: false });
const gujarati = Anek_Gujarati({ subsets: ["gujarati"], axes: ["wdth"], variable: "--anek-gujarati", display: "swap", preload: false, adjustFontFallback: false });
const gurmukhi = Anek_Gurmukhi({ subsets: ["gurmukhi"], axes: ["wdth"], variable: "--anek-gurmukhi", display: "swap", preload: false, adjustFontFallback: false });
const odia = Anek_Odia({ subsets: ["oriya"], axes: ["wdth"], variable: "--anek-odia", display: "swap", preload: false, adjustFontFallback: false });
const nastaliq = Noto_Nastaliq_Urdu({ subsets: ["arabic"], variable: "--noto-nastaliq", display: "swap", preload: false, adjustFontFallback: false });
const naskh = Noto_Naskh_Arabic({ subsets: ["arabic"], variable: "--noto-naskh", display: "swap", preload: false, adjustFontFallback: false });
const meetei = Noto_Sans_Meetei_Mayek({ subsets: ["meetei-mayek"], variable: "--noto-meetei", display: "swap", preload: false, adjustFontFallback: false });
const olChiki = Noto_Sans_Ol_Chiki({ subsets: ["ol-chiki"], variable: "--noto-ol-chiki", display: "swap", preload: false, adjustFontFallback: false });

const fonts = [print, latin, devanagari, bangla, tamil, telugu, kannada, malayalam, gujarati, gurmukhi, odia, nastaliq, naskh, meetei, olChiki]
  .map((f) => f.variable)
  .join(" ");

export const metadata: Metadata = {
  title: "Kitab: read any book in the language you think in",
  description:
    "Photograph a page of a book. Kitab writes your language under every line, reads it aloud, and answers questions about it.",
  // Images come from opengraph-image.png, icon.svg and apple-icon.png in this folder.
  openGraph: { siteName: "Kitab", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffb938",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fonts}>
      <body>
        <LocaleProvider>{children}</LocaleProvider>
        <Analytics />
      </body>
    </html>
  );
}
