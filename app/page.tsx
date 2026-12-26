"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { BOOK_LANGUAGES, OpenBook } from "@/components/OpenBook";
import { Mascot, MascotHead } from "@/components/Mascot";
import { PhotoButton } from "@/components/PhotoButton";
import { sendToReader } from "@/lib/incoming-page";
import { LANGUAGES, findLanguage, htmlLang, languageColor, saveLanguage } from "@/lib/languages";

const GITHUB_URL = "https://github.com/kckckc23/kitab";
const TURN_EVERY_MS = 3400;

export default function HomePage() {
  const router = useRouter();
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

  function openPhoto(file: File) {
    sendToReader(file);
    router.push("/read");
  }

  const lang = findLanguage(language);

  return (
    <div className="home" style={{ "--tint": languageColor(language) } as CSSProperties}>
      <div className="hero">
        <header className="masthead">
          <Link href="/" className="wordmark" aria-label="Kitab home"><Mascot />Kitab</Link>
          <span className="wip"><span className="wip-dot" aria-hidden="true" />Work in progress</span>
          <nav className="masthead-actions">
            <Link href="/shelf" className="masthead-link">Shelf</Link>
            <Link href="/read" className="masthead-link">Open the reader</Link>
          </nav>
        </header>

        <main className="hero-body">
          <div className="hero-copy">
            <h1>
              Any book,<br />in <span key={language} className="hero-language" lang={htmlLang(language)}>{lang.label}</span>
            </h1>
            <p>Kitab reads a page of a physical book out loud in the language you choose, and answers questions about it.</p>
            <div className="actions">
              <PhotoButton source="camera" onPick={openPhoto}>Photograph a page</PhotoButton>
              <PhotoButton source="library" className="button button-quiet" onPick={openPhoto}>Upload a photo</PhotoButton>
              <a className="button button-quiet" href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
              <button type="button" className="button button-quiet" disabled>Demo (soon)</button>
            </div>
          </div>
          <div className="hero-book">
            <MascotHead className="peek" />
            <OpenBook value={language} onPick={pick} />
          </div>
        </main>
      </div>

      <section className="steps" aria-labelledby="how-it-works">
        <h2 id="how-it-works">From page to voice</h2>
        <ol>
          <li>
            <div className="scene scene-snap" aria-hidden="true">
              <div className="mini-page"><i /><i /><i /><i /><i /><i /></div>
              <div className="viewfinder" />
            </div>
            <h3>1. Snap a page</h3>
            <p>Take a photo of a page from the physical book you are reading.</p>
          </li>
          <li>
            <div className="scene scene-pick" aria-hidden="true">
              {BOOK_LANGUAGES.map((code) => (
                <span key={code} lang={htmlLang(code)} style={{ background: languageColor(code) }}>{findLanguage(code).label}</span>
              ))}
            </div>
            <h3>2. Pick a language</h3>
            <p>Choose the language you want to hear the page in.</p>
          </li>
          <li>
            <div className="scene scene-listen" aria-hidden="true">
              <div className="wave">{[34, 62, 100, 72, 44, 86, 58, 28, 66, 40].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>
              <span className="bubble">What does this line mean?</span>
            </div>
            <h3>3. Listen or ask</h3>
            <p>Hear it read aloud, then ask what a word or line means.</p>
          </li>
        </ol>
      </section>

      <section className="languages" aria-labelledby="languages">
        <h2 id="languages">Read in your language</h2>
        <ul>
          {LANGUAGES.map((l) => (
            <li key={l.code}>
              <Link
                href="/read"
                title={l.name}
                aria-label={`Read in ${l.name}`}
                style={{ "--own": languageColor(l.code) } as CSSProperties}
                className={l.tts ? "is-spoken" : undefined}
                onClick={() => saveLanguage(l.code)}
              >
                <span lang={htmlLang(l.code)}>{l.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p>Kitab writes in all 22. The ten in colour can also be heard aloud, with more to come.</p>
      </section>

      <section className="sarvam" aria-labelledby="sarvam">
        <h2 id="sarvam">Built with Sarvam</h2>
        <p>
          <b>Document AI</b> reads the page. <b>Mayura</b> translates. <b>Bulbul</b> speaks.{" "}
          <b>Saaras</b> listens. <b>Prism</b> checks. <b>Sarvam 105B</b> answers. <b>Dictate</b> takes notes.{" "}
          <b>Token Factory</b> helps you remember. <b>Content Studio</b> reads in a voice you love.
        </p>
      </section>

      <footer className="colophon">
        <p>Kitab is a work in progress for the Sarvam Year-End Hackathon 2026.</p>
        <Link href="/shelf">Your shelf</Link>
        <Link href="/read">Open the reader</Link>
      </footer>
    </div>
  );
}
