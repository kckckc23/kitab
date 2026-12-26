"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { findLanguage, htmlLang, languageColor } from "@/lib/languages";

// "The book is in English." / "You think in <language>." and the tab's index letter.
const BOOK_PAGES: Record<string, { tab: string; lines: [string, string] }> = {
  "hi-IN": { tab: "हि", lines: ["किताब अंग्रेज़ी में है।", "आप हिन्दी में सोचते हैं।"] },
  "bn-IN": { tab: "বা", lines: ["বইটি ইংরেজিতে।", "আপনি বাংলায় ভাবেন।"] },
  "ta-IN": { tab: "த", lines: ["புத்தகம் ஆங்கிலத்தில் உள்ளது.", "நீங்கள் தமிழில் சிந்திக்கிறீர்கள்."] },
  "mr-IN": { tab: "म", lines: ["पुस्तक इंग्रजीत आहे.", "तुम्ही मराठीत विचार करता."] },
  "gu-IN": { tab: "ગુ", lines: ["પુસ્તક અંગ્રેજીમાં છે.", "તમે ગુજરાતીમાં વિચારો છો."] },
};
export const BOOK_LANGUAGES = Object.keys(BOOK_PAGES);

function EnglishPage({ code }: { code: string }) {
  return (
    <div className="page page-left">
      <p>The book is in English.</p>
      <p>You think in {findLanguage(code).name}.</p>
    </div>
  );
}

function TranslatedPage({ code }: { code: string }) {
  return (
    <div className="page page-right" lang={htmlLang(code)}>
      {BOOK_PAGES[code].lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}

type Props = { value: string; onPick: (code: string) => void };

/** An open book with a thumb index. Choosing a tab turns the page to that language. */
export function OpenBook({ value, onPick }: Props) {
  const { t, nameOf } = useLocale();
  const [shown, setShown] = useState(value);
  const [turningFrom, setTurningFrom] = useState<string | null>(null);

  // A new value starts a page turn away from whatever was open.
  if (value !== shown) {
    setTurningFrom(shown);
    setShown(value);
  }

  return (
    <div className="book">
      <div className="book-cover" aria-hidden="true" />
      <div className="book-tabs" role="group" aria-label={t("Turn the book to a language")}>
        {BOOK_LANGUAGES.map((code) => (
          <button
            key={code}
            type="button"
            style={{ background: languageColor(code) }}
            aria-label={nameOf(findLanguage(code))}
            aria-pressed={code === value}
            onClick={() => onPick(code)}
          >
            <span lang={htmlLang(code)}>{BOOK_PAGES[code].tab}</span>
          </button>
        ))}
      </div>
      <div className="book-pages">
        <EnglishPage code={turningFrom ?? shown} />
        <TranslatedPage code={shown} />
        {turningFrom ? (
          <div key={shown} className="leaf" aria-hidden="true" onAnimationEnd={() => setTurningFrom(null)}>
            <div className="leaf-face"><TranslatedPage code={turningFrom} /></div>
            <div className="leaf-face leaf-back"><EnglishPage code={shown} /></div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
