"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { BookSpines } from "@/components/BookSpines";
import { BOOK_LANGUAGES, OpenBook } from "@/components/OpenBook";
import { LocalePicker } from "@/components/LocalePicker";
import { useLocale } from "@/components/LocaleProvider";
import { Mascot, MascotHead } from "@/components/Mascot";
import { PhotoButton } from "@/components/PhotoButton";
import { goalYear } from "@/lib/books";
import { SAMPLE_KEY, SAMPLE_PAGE, sendToReader, type IncomingPage } from "@/lib/incoming-page";
import { LANGUAGES, findLanguage, htmlLang, languageColor, saveLanguage } from "@/lib/languages";

const GITHUB_URL = "https://github.com/kckckc23/kitab";
const PRODUCTS =
  "**Document AI** reads the page. **Mayura / Sarvam-Translate** translates. **Bulbul** speaks. **Saaras** listens. **Prism** checks. **Sarvam 105B** answers. **Dictate** takes notes. **Token Factory** helps you remember. **Content Studio** reads in a voice you love. **Voice Agents** talk with you. **Cowork** recaps your week.";
const TURN_EVERY_MS = 3400;

export default function HomePage() {
  const router = useRouter();
  const { t, nameOf } = useLocale();
  const [language, setLanguage] = useState(BOOK_LANGUAGES[0]);
  const [turning, setTurning] = useState(true);

  // Leafs through the languages once, then rests. Any choice stops it.
  useEffect(() => {
    if (!turning || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => {
      const next = (BOOK_LANGUAGES.indexOf(language) + 1) % BOOK_LANGUAGES.length;
      setLanguage(BOOK_LANGUAGES[next]);
      if (next === 0) setTurning(false);
    }, TURN_EVERY_MS);
    return () => clearTimeout(timer);
  }, [language, turning]);

  function pick(code: string) {
    setTurning(false);
    setLanguage(code);
    saveLanguage(code);
  }

  function open(page: IncomingPage) {
    sendToReader(page);
    router.push("/read");
  }

  const lang = findLanguage(language);

  return (
    <div className="home" style={{ "--tint": languageColor(language) } as CSSProperties}>
      <div className="hero">
        <header className="masthead">
          <Link href="/" className="wordmark" aria-label={t("Kitab home")}><Mascot />Kitab</Link>
          <span className="wip"><span className="wip-dot" aria-hidden="true" />{t("Work in progress")}</span>
          <nav className="masthead-actions">
            <LocalePicker />
            <Link href="/shelf" className="masthead-link">{t("Shelf")}</Link>
            <Link href="/read" className="masthead-link">{t("Open the reader")}</Link>
          </nav>
        </header>

        <main className="hero-body">
          <div className="hero-copy">
            <h1>
              {t("Any book,|in {language}").split("|").map((line) => {
                const [before, after] = line.split("{language}");
                return (
                  <span key={line} className="hero-line">
                    {before}
                    {after === undefined ? null : <><span key={language} className="hero-language" lang={htmlLang(language)}>{lang.label}</span>{after}</>}
                  </span>
                );
              })}
            </h1>
            <p>{t("Kitab reads a page of a physical book out loud in the language you choose, and answers questions about it.")}</p>
            <div className="actions">
              <PhotoButton source="camera" onPick={open}>{t("Photograph a page")}</PhotoButton>
              <PhotoButton source="library" className="button button-quiet" onPick={open}>{t("Upload a photo")}</PhotoButton>
              <button type="button" className="button button-quiet" onClick={() => open({ key: SAMPLE_KEY, text: SAMPLE_PAGE })}>{t("Try a sample page")}</button>
              <a className="button button-quiet" href="https://youtu.be/i1K5wwkPOoI" target="_blank" rel="noopener noreferrer">{t("Demo")}</a>
              <a className="button button-quiet" href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
                          </div>
          </div>
          <div className="hero-book">
            <MascotHead className="peek" />
            <OpenBook value={language} onPick={pick} />
          </div>
        </main>
      </div>

      <section className="steps" aria-labelledby="how-it-works">
        <h2 id="how-it-works">{t("From page to voice")}</h2>
        <ol>
          <li>
            <div className="scene scene-snap" aria-hidden="true">
              <div className="mini-page"><i /><i /><i /><i /><i /><i /></div>
              <div className="viewfinder" />
            </div>
            <h3>1. {t("Snap a page")}</h3>
            <p>{t("Take a photo of a page from the physical book you are reading.")}</p>
          </li>
          <li>
            <div className="scene scene-pick" aria-hidden="true">
              {BOOK_LANGUAGES.map((code) => (
                <span key={code} lang={htmlLang(code)} style={{ background: languageColor(code) }}>{findLanguage(code).label}</span>
              ))}
            </div>
            <h3>2. {t("Pick a language")}</h3>
            <p>{t("Choose the language you want to hear the page in.")}</p>
          </li>
          <li>
            <div className="scene scene-listen" aria-hidden="true">
              <div className="wave">{[34, 62, 100, 72, 44, 86, 58, 28, 66, 40].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>
              <span className="bubble">{t("What does this line mean?")}</span>
            </div>
            <h3>3. {t("Listen or ask")}</h3>
            <p>{t("Hear it read aloud, then ask what a word or line means.")}</p>
          </li>
        </ol>
      </section>

      <section className="reasons">
        <div className="reason reason-voice">
          <div className="reason-art" aria-hidden="true">
            <span className="bubble" lang="hi">बस एक पन्ना और।</span>
            <div className="wave">{[30, 58, 92, 70, 100, 64, 38, 76, 50, 26].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>
          </div>
          <h2>{t("Hear it in a voice you love")}</h2>
          <p>{t("Ask a parent, a grandparent or a friend to read a few lines. With their permission, Kitab reads your pages in their voice.")}</p>
          <button type="button" className="button" onClick={() => open("voice")}>{t("Record a voice")}</button>
        </div>
        <div className="reason reason-goal">
          <div className="reason-art" aria-hidden="true"><BookSpines done={5} goal={12} /></div>
          <h2>{t("Make reading your {year} resolution", { year: goalYear() })}</h2>
          <p>{t("Set a goal, add your books and save the pages you want to remember. Kitab keeps count on this device.")}</p>
          <Link href="/shelf" className="button">{t("Set my goal")}</Link>
        </div>
      </section>

      <section className="languages" aria-labelledby="languages">
        <h2 id="languages">{t("Read in your language")}</h2>
        <ul>
          {LANGUAGES.map((l) => (
            <li key={l.code}>
              <Link
                href="/read"
                title={nameOf(l)}
                aria-label={t("Read in {language}", { language: nameOf(l) })}
                style={{ "--own": languageColor(l.code) } as CSSProperties}
                className={l.tts ? "is-spoken" : undefined}
                onClick={() => saveLanguage(l.code)}
              >
                <span lang={htmlLang(l.code)}>{l.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p>{t("Kitab writes in all 22. The ten in colour can also be heard aloud, with more to come.")}</p>
      </section>

      <section className="sarvam" aria-labelledby="sarvam">
        <h2 id="sarvam">{t("Built with Sarvam")}</h2>
        <p>
          {t(PRODUCTS).split("**").map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}
        </p>
      </section>

      <footer className="colophon">
        <p>{t("Kitab is a work in progress for the Sarvam Year-End Hackathon 2026.")}</p>
        <Link href="/shelf">{t("Your shelf")}</Link>
        <Link href="/read">{t("Open the reader")}</Link>
      </footer>
    </div>
  );
}
