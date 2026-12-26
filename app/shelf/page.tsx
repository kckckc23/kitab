"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { LocalePicker } from "@/components/LocalePicker";
import { useLocale } from "@/components/LocaleProvider";
import { Mascot } from "@/components/Mascot";
import { Resolution } from "@/components/Resolution";
import { messageOf, post } from "@/lib/api";
import { loadBooks, saveBooks, type Book } from "@/lib/books";
import { sendToReader } from "@/lib/incoming-page";
import { DEFAULT_LANGUAGE, chatLanguage, findLanguage, languageColor, loadLanguage } from "@/lib/languages";
import { loadNotes } from "@/lib/notes";
import { loadShelf, rankPages, reviewCard, saveShelf, type ShelfPage } from "@/lib/shelf";

const WEEK = 7 * 24 * 60 * 60 * 1000;

export default function ShelfPageView() {
  const router = useRouter();
  const { locale, t, tError } = useLocale();
  const [pages, setPages] = useState<ShelfPage[] | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [showAnswer, setShowAnswer] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<string[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [canRecap, setCanRecap] = useState(false);
  const [recap, setRecap] = useState("");
  const [recapping, setRecapping] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setPages(loadShelf());
    setBooks(loadBooks());
    setLanguage(loadLanguage());
    fetch("/api/coach").then((res) => res.json()).then((c: { enabled?: boolean }) => setCanRecap(Boolean(c.enabled))).catch(() => undefined);
  }, []);

  const all = pages ?? [];
  const now = Date.now();
  const due = all.flatMap((page) => page.cards.map((card, index) => ({ page, card, index }))).filter((d) => d.card.dueAt <= now);
  const current = due[0];
  const shown = found ? found.map((key) => all.find((p) => p.key === key)).filter((p): p is ShelfPage => Boolean(p)) : all;
  const inBook = (id: string) => all.filter((p) => p.bookId === id);
  const groups = [
    ...books.map((b) => ({ id: b.id, title: b.title, pages: inBook(b.id) })),
    { id: "other", title: t("Other pages"), pages: all.filter((p) => !books.some((b) => b.id === p.bookId)) },
  ].filter((g) => g.pages.length);
  const thisWeek = all.filter((p) => now - p.savedAt < WEEK);

  function update(next: ShelfPage[]) {
    setPages(next);
    saveShelf(next);
  }

  function updateBooks(next: Book[]) {
    setBooks(next);
    saveBooks(next);
  }

  function answer(remembered: boolean) {
    if (!current) return;
    setShowAnswer(false);
    update(all.map((p) => (p.key !== current.page.key ? p : {
      ...p, cards: p.cards.map((c, i) => (i === current.index ? reviewCard(c, remembered) : c)),
    })));
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) { setFound(null); return; }
    setSearching(true);
    setError("");
    try {
      const { vector } = await post<{ vector: number[] }>("/api/embed", { text: query, kind: "query" }, "The search could not run. Try again.");
      setFound(rankPages(all, vector).slice(0, 3).map((p) => p.key));
    } catch (err) {
      setError(tError(messageOf(err, "The search could not run. Try again.")));
    } finally {
      setSearching(false);
    }
  }

  async function writeRecap() {
    setRecapping(true);
    setError("");
    try {
      const keys = new Set(thisWeek.map((p) => p.key));
      const reply = await post<{ recap: string }>("/api/coach", {
        pages: thisWeek.map((p) => p.text),
        notes: loadNotes().filter((n) => keys.has(n.pageKey)).map((n) => n.text),
        language: chatLanguage(findLanguage(language)),
      }, "The recap could not be written. Try again.");
      setRecap(reply.recap);
    } catch (err) {
      setError(tError(messageOf(err, "The recap could not be written. Try again.")));
    } finally {
      setRecapping(false);
    }
  }

  function renderPages(list: ShelfPage[]) {
    return (
      <ul className="shelf-pages">
        {list.map((p) => (
          <li key={p.key} style={{ "--own": languageColor(p.lang) } as CSSProperties}>
            <p className="print" dir="auto">{p.text.replace(/^#+\s*/gm, "").replace(/\*\*/g, "")}</p>
            <footer>
              <span>{new Date(p.savedAt).toLocaleDateString(locale, { day: "numeric", month: "short" })}</span>
              <button type="button" className="text-button" onClick={() => { sendToReader({ key: p.key, text: p.text }); router.push("/read"); }}>{t("Open")}</button>
              <button type="button" className="text-button" onClick={() => update(all.filter((x) => x.key !== p.key))}>{t("Remove")}</button>
            </footer>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="shell" style={{ "--tint": languageColor(language) } as CSSProperties}>
      <header className="masthead">
        <Link href="/" className="wordmark" aria-label={t("Kitab home")}><Mascot />Kitab</Link>
        <div className="masthead-actions">
          <LocalePicker />
          <Link href="/read" className="masthead-link">{t("Read a page")}</Link>
        </div>
      </header>

      <main className="shelf">
        <h1>{t("Your shelf")}</h1>

        {pages ? <Resolution books={books} pagesIn={(id) => inBook(id).length} onBooks={updateBooks} /> : null}

        {pages && !all.length ? (
          <>
            <p className="shelf-empty">{t("Pages you remember are kept here, on this device. Read one, then choose “Remember this page”.")}</p>
            <Link href="/read" className="button">{t("Read a page")}</Link>
          </>
        ) : null}

        {current ? (
          <section className="recall" aria-label={t("Your shelf")}>
            <p className="recall-count">{due.length === 1 ? t("1 question today") : t("{count} questions today", { count: due.length })}</p>
            <p className="recall-question" dir="auto">{current.card.question}</p>
            {showAnswer ? (
              <>
                <p className="recall-answer" dir="auto" role="status">{current.card.answer}</p>
                <div className="actions">
                  <button type="button" className="button" onClick={() => answer(true)}>{t("I remembered")}</button>
                  <button type="button" className="button button-quiet" onClick={() => answer(false)}>{t("Ask me again tomorrow")}</button>
                </div>
              </>
            ) : <button type="button" className="button" onClick={() => setShowAnswer(true)}>{t("Show the answer")}</button>}
          </section>
        ) : all.length ? <p className="shelf-empty">{t("Nothing to answer today. Kitab will ask again when it’s time.")}</p> : null}

        {all.length ? (
          <>
            <div className="shelf-tools">
              <form className="shelf-search" role="search" onSubmit={(e) => void search(e)}>
                <input
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); if (!e.target.value) setFound(null); }}
                  aria-label={t("Find a page by what it was about")}
                  placeholder={t("Find a page by what it was about")}
                  enterKeyHint="search"
                />
                <button type="submit" className="text-button" disabled={searching}>{searching ? t("Looking…") : t("Find")}</button>
              </form>
              {canRecap && thisWeek.length ? (
                <button type="button" className="button" disabled={recapping} onClick={() => void writeRecap()}>{recapping ? t("Writing your recap…") : t("Recap my week")}</button>
              ) : null}
            </div>
            {error ? <p className="correction" role="alert">{error}</p> : null}
            {recap ? <p className="recap ink" dir="auto" role="status">{recap}</p> : null}
            {found ? <p>{t("Closest matches first.")} <button type="button" className="text-button" onClick={() => { setFound(null); setQuery(""); }}>{t("Show all pages")}</button></p> : null}
            {found || groups.length === 1 && groups[0].id === "other"
              ? renderPages(shown)
              : groups.map((g) => (
                <section key={g.id} className="shelf-group">
                  <h2 dir="auto">{g.title}</h2>
                  {renderPages(g.pages)}
                </section>
              ))}
          </>
        ) : null}
      </main>
    </div>
  );
}
