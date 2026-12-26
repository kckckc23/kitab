"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { BookPicker } from "@/components/BookPicker";
import { LanguageDialog } from "@/components/LanguageDialog";
import { LanguageGrid } from "@/components/LanguageGrid";
import { LocalePicker } from "@/components/LocalePicker";
import { useLocale } from "@/components/LocaleProvider";
import { Mascot } from "@/components/Mascot";
import { PhotoButton } from "@/components/PhotoButton";
import { TalkDialog, type TalkAgent } from "@/components/TalkDialog";
import { VoiceDialog } from "@/components/VoiceDialog";
import { messageOf, post, postForAudio } from "@/lib/api";
import { loadBooks, loadLastBook, logReadingDay, saveBooks, saveLastBook, type Book } from "@/lib/books";
import { SAMPLE_KEY, SAMPLE_PAGE, takeIncomingPage } from "@/lib/incoming-page";
import { DEFAULT_LANGUAGE, canSpeak, chatLanguage, findLanguage, htmlLang, languageColor, loadLanguage, saveLanguage } from "@/lib/languages";
import { loadNotes, saveNotes, type Note } from "@/lib/notes";
import { toPassages, type Passage } from "@/lib/passages";
import { preparePhoto } from "@/lib/photo";
import { audioForm, canRecord, startRecording, type Recording } from "@/lib/recording";
import { loadShelf, rememberPage, updatePage, type Translations } from "@/lib/shelf";
import { loadVoiceClip, loadVoiceName } from "@/lib/voice-clip";

type Answer = { id: string; line: number | null; question: string; text: string | null; error?: boolean };
type Stage = "empty" | "language" | "reading" | "failed" | "ready";
type Recorder = { state: "idle" } | { state: "recording" | "saving"; purpose: "note" | "question" };
type Remembering = "no" | "saving" | "yes";
type Playback = { line: number; state: "loading" | "playing" | "paused" };

const TRANSLATE_WORKERS = 3;
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function ReadPage() {
  const { locale, t, tError, nameOf } = useLocale();
  const [stage, setStage] = useState<Stage>("empty");
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [readError, setReadError] = useState("");
  const [pageText, setPageText] = useState("");
  const [pageKey, setPageKey] = useState("");
  const [passages, setPassages] = useState<Passage[]>([]);

  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [picking, setPicking] = useState(false);
  const [glosses, setGlosses] = useState<Record<number, string>>({});
  // The sample page is translated only when the reader asks, so looking at it costs nothing.
  const [untranslated, setUntranslated] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState("");

  const [selected, setSelected] = useState<number | null>(null);
  const [playback, setPlayback] = useState<Playback | null>(null);
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [recorder, setRecorder] = useState<Recorder>({ state: "idle" });
  const [dockError, setDockError] = useState("");
  const [voiceClip, setVoiceClip] = useState<Blob | null>(null);
  const [changingVoice, setChangingVoice] = useState(false);
  const [books, setBooks] = useState<Book[]>([]);
  const [bookId, setBookId] = useState<string | null>(null);
  const [remembering, setRemembering] = useState<Remembering>("no");
  const [rememberError, setRememberError] = useState("");
  const [talkAgent, setTalkAgent] = useState<TalkAgent | null>(null);
  const [talking, setTalking] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCache = useRef(new Map<string, Promise<string>>());
  const glossCache = useRef(new Map<string, string>());
  // Each run counter lets a late response notice that the reader has moved on.
  const pageRun = useRef(0);
  const translateRun = useRef(0);
  const playRun = useRef(0);
  const recording = useRef<Recording | null>(null);

  const lang = findLanguage(language);
  const asking = answers.some((a) => a.text === null);

  useEffect(() => {
    const code = loadLanguage();
    setLanguage(code);
    setNotes(loadNotes());
    setVoiceClip(loadVoiceClip());
    setBooks(loadBooks());
    fetch("/api/talk").then((res) => res.json()).then((t: { agent?: TalkAgent | null }) => setTalkAgent(t.agent ?? null)).catch(() => undefined);
    const incoming = takeIncomingPage();
    if (incoming instanceof File) choosePhoto(incoming);
    else if (incoming === "voice") setChangingVoice(true);
    else if (incoming) openText(incoming.text, incoming.key, code);
    // Runs once: picks up whatever the home screen handed over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => {
    const cache = audioCache.current;
    return () => {
      forgetAudio(cache);
      recording.current?.stop();
    };
  }, []);

  function forgetAudio(cache: Map<string, Promise<string>>) {
    cache.forEach((url) => void url.then(URL.revokeObjectURL, () => undefined));
    cache.clear();
  }

  function stopAudio() {
    playRun.current++;
    audioRef.current?.pause();
    setPlayback(null);
  }

  /* Opening a page */

  function clearPage() {
    stopAudio();
    pageRun.current++;
    translateRun.current++;
    forgetAudio(audioCache.current);
    glossCache.current.clear();
    setPassages([]); setGlosses({}); setAnswers([]); setSelected(null); setPageText(""); setPageKey("");
    setUntranslated(false); setTranslating(false); setTranslateError(""); setDockError(""); setReadError(""); setRememberError(""); setTalking(false);
  }

  /** A new photo waits here until the reader picks a language. */
  function choosePhoto(file: File) {
    clearPage();
    setPhoto({ file, url: URL.createObjectURL(file) });
    setStage("language");
    window.scrollTo(0, 0);
  }

  function readIn(code: string) {
    if (!photo) return;
    setLanguage(code);
    saveLanguage(code);
    window.scrollTo(0, 0);
    void readPhoto(photo.file, code);
  }

  async function readPhoto(file: File, code: string) {
    clearPage();
    const run = pageRun.current;
    setStage("reading");
    try {
      const form = new FormData();
      form.append("file", await preparePhoto(file));
      const { text } = await post<{ text?: string }>("/api/parse", form, "This page could not be read. Try again.");
      if (run !== pageRun.current) return;
      if (!text?.trim()) throw new Error("No text was found in this photo. Try again in better light, with the page filling the frame.");
      logReadingDay();
      show(text.trim(), `${file.name}:${text.trim().slice(0, 48)}`, code);
    } catch (e) {
      if (run !== pageRun.current) return;
      setReadError(tError(messageOf(e, "This page could not be read. Try again.")));
      setStage("failed");
    }
  }

  function openText(text: string, key: string, code: string) {
    clearPage();
    setPhoto(null);
    show(text, key, code);
  }

  function startOver() {
    clearPage();
    setPhoto(null);
    setStage("empty");
    window.scrollTo(0, 0);
  }

  function show(text: string, key: string, code: string) {
    const next = toPassages(text);
    setPageText(text);
    setPageKey(key);
    const saved = loadShelf().find((p) => p.key === key);
    setRemembering(saved ? "yes" : "no");
    setBookId(saved ? saved.bookId ?? null : key === SAMPLE_KEY ? null : loadLastBook(loadBooks()));
    for (const [code, lines] of Object.entries(saved?.translations ?? {})) {
      for (const [i, gloss] of Object.entries(lines)) glossCache.current.set(`${code}:${i}`, gloss);
    }
    setPassages(next);
    setStage("ready");
    const isTranslated = next.every((_, i) => glossCache.current.has(`${code}:${i}`));
    if (key === SAMPLE_KEY && !isTranslated) setUntranslated(true);
    else void translate(next, code, key);
  }

  /* Translation */

  /** Keeps a shelf page's translations, so opening it again is instant and free. */
  function keepTranslations(key: string) {
    const translations: Translations = {};
    glossCache.current.forEach((gloss, id) => {
      const [code, i] = id.split(":");
      (translations[code] ??= {})[Number(i)] = gloss;
    });
    updatePage(key, { translations });
  }

  async function translate(lines: Passage[], code: string, key = pageKey) {
    const run = ++translateRun.current;
    setUntranslated(false);
    const have: Record<number, string> = {};
    const queue: number[] = [];
    lines.forEach((_, i) => {
      const cached = glossCache.current.get(`${code}:${i}`);
      if (cached) have[i] = cached;
      else queue.push(i);
    });
    setGlosses(have);
    setTranslateError("");
    if (!queue.length) { setTranslating(false); return; }
    setTranslating(true);

    let failure = "";
    async function worker() {
      while (queue.length && !failure && run === translateRun.current) {
        const i = queue.shift() as number;
        try {
          const { translatedText } = await post<{ translatedText?: string }>(
            "/api/translate",
            { text: lines[i].text, targetLanguage: code, sourceLanguage: "auto" },
            "The translation did not come through.",
          );
          if (run !== translateRun.current) return;
          const gloss = translatedText?.trim();
          if (!gloss) throw new Error("The translation came back empty.");
          glossCache.current.set(`${code}:${i}`, gloss);
          setGlosses((g) => ({ ...g, [i]: gloss }));
        } catch (e) {
          failure ||= tError(messageOf(e, "The translation did not come through."));
        }
      }
    }
    await Promise.all(Array.from({ length: TRANSLATE_WORKERS }, worker));
    if (run !== translateRun.current) return;
    setTranslating(false);
    setTranslateError(failure);
    keepTranslations(key);
  }

  function changeLanguage(code: string) {
    if (code === language) return;
    stopAudio();
    setDockError("");
    setLanguage(code);
    saveLanguage(code);
    if (passages.length && !untranslated) void translate(passages, code);
  }

  /* Listening */

  function changeVoice(clip: Blob | null) {
    stopAudio();
    forgetAudio(audioCache.current);
    setVoiceClip(clip);
  }

  function audioFor(line: number, text: string): Promise<string> {
    const key = `${language}:${line}`;
    const cached = audioCache.current.get(key);
    if (cached) return cached;
    const failed = "The audio could not be made. Try again.";
    let url: Promise<string>;
    if (voiceClip) {
      const form = new FormData();
      form.append("voice", voiceClip, "voice.wav");
      form.append("text", text);
      form.append("languageCode", language);
      url = postForAudio("/api/voice", form, failed);
    } else {
      url = postForAudio("/api/tts", { text, languageCode: language }, failed);
    }
    audioCache.current.set(key, url);
    url.catch(() => audioCache.current.delete(key));
    return url;
  }

  async function playLine(line: number) {
    const audio = audioRef.current;
    if (!audio) return;
    const run = ++playRun.current;
    audio.pause();
    setDockError("");
    if (!canSpeak(lang, voiceClip !== null)) {
      setDockError(t("{language} can’t be read aloud yet. Choose a language under “Read and listen”.", { language: nameOf(lang) }));
      return;
    }
    const text = glosses[line];
    if (!text) {
      setPlayback(null);
      setDockError(translating ? t("That line is still being translated. Try again in a moment.") : t("Some lines weren’t translated."));
      return;
    }
    setPlayback({ line, state: "loading" });
    try {
      const url = await audioFor(line, text);
      if (run !== playRun.current) return;
      audio.src = url;
      await audio.play();
      if (run !== playRun.current) return;
      setPlayback({ line, state: "playing" });
      document.getElementById(`line-${line}`)?.scrollIntoView({ block: "nearest" });
      if (glosses[line + 1]) audioFor(line + 1, glosses[line + 1]).catch(() => undefined);
    } catch (e) {
      if (run !== playRun.current) return;
      setPlayback(null);
      setDockError(tError(messageOf(e, "The audio could not be played.")));
    }
  }

  /** iOS only lets an element play later if it first played inside a tap. */
  function startPlaying(line: number) {
    const audio = audioRef.current;
    if (audio && !audio.src) {
      audio.src = SILENCE;
      void audio.play().catch(() => undefined);
    }
    void playLine(line);
  }

  function togglePlay() {
    const audio = audioRef.current;
    if (playback?.state === "playing") {
      audio?.pause();
      setPlayback({ ...playback, state: "paused" });
    } else if (playback?.state === "paused") {
      void audio?.play();
      setPlayback({ ...playback, state: "playing" });
    } else if (playback) {
      stopAudio();
    } else {
      startPlaying(selected ?? 0);
    }
  }

  function onAudioEnded() {
    if (playback?.state !== "playing") return; // the silent unlock clip also ends
    if (playback.line + 1 < passages.length) void playLine(playback.line + 1);
    else setPlayback(null);
  }

  /* Asking */

  async function ask(text: string, line: number | null, shownAs = text) {
    const q = text.trim();
    if (!q || asking) return;
    const id = newId();
    const run = pageRun.current;
    const settle = (patch: Partial<Answer>) => {
      if (run !== pageRun.current) return;
      setAnswers((all) => all.map((a) => (a.id === id ? { ...a, ...patch } : a)));
      reveal(id);
    };
    setAnswers((all) => [...all, { id, line, question: shownAs.trim(), text: null }]);
    setQuestion("");
    reveal(id);
    const body = {
      pageText,
      language: chatLanguage(lang),
      question: line === null ? q : `${q}\n\nThe question is about this line: "${passages[line].text}"`,
    };
    try {
      const gate = await post<{ canAnswer?: boolean; confidence?: number }>("/api/can-answer", body, "The question could not be checked. Try again.");
      if (!gate.canAnswer || (gate.confidence ?? 0) < 0.6) {
        settle({ text: t("This page doesn’t say. Kitab only answers from the page in front of you.") });
        return;
      }
      const { answer } = await post<{ answer?: string }>("/api/ask", body, "The answer did not come through. Try again.");
      if (!answer?.trim()) throw new Error("The answer came back empty. Try again.");
      settle({ text: await inReaderLanguage(answer.trim()) });
    } catch (e) {
      settle({ text: tError(messageOf(e, "The answer did not come through. Try again.")), error: true });
    }
  }

  /** Answers come back in English for languages the chat model does not write. */
  async function inReaderLanguage(answer: string): Promise<string> {
    if (chatLanguage(lang) !== "English") return answer;
    try {
      const { translatedText } = await post<{ translatedText?: string }>(
        "/api/translate", { text: answer, targetLanguage: language, sourceLanguage: "en-IN" }, "",
      );
      return translatedText?.trim() || answer;
    } catch {
      return answer;
    }
  }

  function reveal(id: string) {
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "nearest" }));
  }

  function onAskSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(question, selected);
  }

  /* Notes */

  function updateNotes(change: (prev: Note[]) => Note[]) {
    const next = change(loadNotes());
    saveNotes(next);
    setNotes(next);
  }

  async function record(purpose: "note" | "question", line: number | null) {
    if (recorder.state !== "idle") return;
    setDockError("");
    if (!canRecord()) {
      setDockError(t("This browser can’t record audio. Try Chrome or Safari."));
      return;
    }
    stopAudio();
    const noteLang = language;
    const notePage = pageKey;
    try {
      recording.current = await startRecording({
        maxMs: purpose === "question" ? 28_000 : 120_000, // questions go to an API that takes 30 seconds at most
        onDone: (audio) => {
          recording.current = null;
          setRecorder({ state: "saving", purpose });
          void (purpose === "note" ? saveNote(audio, noteLang, notePage, line) : hearQuestion(audio, line));
        },
      });
      setRecorder({ state: "recording", purpose });
    } catch {
      setDockError(t("Kitab can’t use the microphone. Allow it in your browser’s site settings, then try again."));
    }
  }

  async function hearQuestion(audio: Blob, line: number | null) {
    const run = pageRun.current;
    try {
      if (!audio.size) throw new Error("Nothing was recorded. Try again.");
      const { text } = await post<{ text: string }>("/api/listen", await audioForm(audio, "question"), "Your question could not be heard. Try again.");
      if (run === pageRun.current) void ask(text, line);
    } catch (e) {
      setDockError(tError(messageOf(e, "Your question could not be heard. Try again.")));
    } finally {
      setRecorder({ state: "idle" });
    }
  }

  async function saveNote(audio: Blob, noteLang: string, notePage: string, line: number | null) {
    try {
      if (!audio.size) throw new Error("Nothing was recorded. Try again.");
      const form = await audioForm(audio, "note");
      form.append("languageCode", noteLang);
      const { text } = await post<{ text?: string }>("/api/note", form, "The note could not be saved. Try again.");
      if (!text?.trim()) throw new Error("No speech was heard. Try again, closer to the microphone.");
      const note: Note = { id: newId(), text: text.trim(), createdAt: new Date().toISOString(), lang: noteLang, pageKey: notePage, line };
      updateNotes((prev) => [note, ...prev]);
      reveal(note.id);
    } catch (e) {
      setDockError(tError(messageOf(e, "The note could not be saved. Try again.")));
    } finally {
      setRecorder({ state: "idle" });
    }
  }

  /* Remembering */

  function chooseBook(id: string | null) {
    setBookId(id);
    saveLastBook(id);
    updatePage(pageKey, { bookId: id });
  }

  function addBook(book: Book) {
    const next = [...books, book];
    setBooks(next);
    saveBooks(next);
    chooseBook(book.id);
  }

  async function remember() {
    const run = pageRun.current;
    setRemembering("saving");
    setRememberError("");
    try {
      await rememberPage({ key: pageKey, text: pageText, lang: language, bookId, questionLanguage: chatLanguage(lang) });
      logReadingDay();
      if (run !== pageRun.current) return;
      setRemembering("yes");
      keepTranslations(pageKey);
    } catch (e) {
      if (run !== pageRun.current) return;
      setRemembering("no");
      setRememberError(tError(messageOf(e, "This page could not be saved. Try again.")));
    }
  }

  /* Rendering */

  const pageNotes = notes.filter((n) => !n.pageKey || n.pageKey === pageKey);

  function renderNote(n: Note) {
    return (
      <div key={n.id} id={n.id} className="jotting">
        <p className="ink" lang={htmlLang(n.lang)} dir="auto">{n.text}</p>
        <p className="jotting-meta">
          {new Date(n.createdAt).toLocaleDateString(locale, { day: "numeric", month: "short" })}
          <button type="button" className="text-button" onClick={() => updateNotes((prev) => prev.filter((x) => x.id !== n.id))} aria-label={`${t("Delete")}: ${n.text.slice(0, 40)}`}>
            {t("Delete")}
          </button>
        </p>
      </div>
    );
  }

  function renderJottings(line: number | null) {
    const inLine = (l: number | null | undefined) =>
      line === null ? l == null || l >= passages.length : l === line;
    const items = [
      ...answers.filter((a) => inLine(a.line)).map((a) => (
        <div key={a.id} id={a.id} className="jotting">
          <p className="jotting-question">{a.question}</p>
          {a.text === null
            ? <p className="jotting-wait">{t("Checking the page…")}</p>
            : <p className={a.error ? "correction" : "ink"} dir="auto">{a.text}</p>}
        </div>
      )),
      ...pageNotes.filter((n) => inLine(n.line)).map(renderNote),
    ];
    return items.length ? items : null;
  }

  const footJottings = stage === "ready" ? renderJottings(null) : null;
  const playLabel = playback?.state === "playing" ? t("Pause") : playback?.state === "paused" ? t("Resume") : playback ? t("Loading…") : selected !== null ? t("Play from here") : t("Play page");

  const voiceName = voiceClip ? loadVoiceName() : "";
  const voiceButton = (
    <button type="button" className="voice-button" onClick={() => { stopAudio(); setChangingVoice(true); }}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M4 10v4M8 6.500v11M12 3v18M16 7.500v9M20 10.500v3" /></svg>
      {!voiceClip ? t("Hear it in a voice you love") : voiceName ? t("Voice: {name}", { name: voiceName }) : t("Your recorded voice.")}
    </button>
  );

  return (
    <div className={`shell ${stage === "ready" ? "has-dock" : ""}`} style={{ "--tint": languageColor(language) } as CSSProperties}>
      <header className="masthead">
        <Link href="/" className="wordmark" aria-label={t("Kitab home")}><Mascot />Kitab</Link>
        <div className="masthead-actions">
          <LocalePicker />
          <Link href="/shelf" className="masthead-link shelf-link">{t("Shelf")}</Link>
          {stage === "language" ? null : <button type="button" className="language-button" onClick={() => setPicking(true)} aria-label={t("Language: {language}. Change", { language: nameOf(lang) })}>
            <span lang={htmlLang(language)}>{lang.label}</span>
          </button>}
          {stage === "ready" ? <button type="button" className="masthead-link" onClick={startOver}>{t("New page")}</button> : null}
        </div>
      </header>

      {stage === "empty" ? (
        <main className="blank">
          <PhotoButton source="camera" className="capture" onPick={choosePhoto}>
            <span className="viewfinder" aria-hidden="true" />
            <strong>{t("Photograph a page")}</strong>
            <span>{t("Fill the frame with one page, in good light.")}</span>
          </PhotoButton>
          <div className="blank-copy">
            <h1>{t("Which page are you on?")}</h1>
            <p>{t("Take or upload a photo, then choose the language to read it in.")}</p>
            <div className="actions">
              <PhotoButton source="library" className="button button-quiet" onPick={choosePhoto}>{t("Upload a photo")}</PhotoButton>
              <button type="button" className="button button-quiet" onClick={() => openText(SAMPLE_PAGE, SAMPLE_KEY, language)}>{t("Try a sample page")}</button>
            </div>
            {voiceButton}
          </div>
          {notes.length ? <section className="foot" aria-label={t("Your notes")}><h2>{t("Your notes")}</h2>{notes.map(renderNote)}</section> : null}
        </main>
      ) : null}

      {photo && stage === "language" ? (
        <main className="developing choosing">
          <div className="photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt={t("Your photo of the page")} />
          </div>
          <div>
            <h1>{t("Read it in which language?")}</h1>
            <p>{t("Pick one and Kitab starts reading.")}</p>
            <div className="language-choice"><LanguageGrid value={language} onPick={readIn} /></div>
            <button type="button" className="text-button" onClick={startOver}>{t("Use another photo")}</button>
          </div>
        </main>
      ) : null}

      {photo && (stage === "reading" || stage === "failed") ? (
        <main className="developing">
          <div className={`photo ${stage === "reading" ? "is-reading" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt={t("Your photo of the page")} />
          </div>
          {stage === "reading" ? (
            <div role="status">
              <h1>{t("Reading your page")}</h1>
              <p>{t("This usually takes a few seconds, and up to a minute for a full page.")}</p>
            </div>
          ) : (
            <div role="alert">
              <h1>{t("This page didn’t come through")}</h1>
              <p className="correction">{readError}</p>
              <div className="actions">
                <button type="button" className="button" onClick={() => void readPhoto(photo.file, language)}>{t("Try again")}</button>
                <button type="button" className="text-button" onClick={startOver}>{t("Use another photo")}</button>
              </div>
            </div>
          )}
        </main>
      ) : null}

      {stage === "ready" ? (
        <main className="sheet reading">
          {voiceButton}
          <h1 className="sr-only">{t("Your page in {language}", { language: nameOf(lang) })}</h1>
          {passages.map((p, i) => {
            const isSelected = selected === i;
            return (
              <div
                key={i}
                id={`line-${i}`}
                className={["passage", p.startsParagraph && "starts-paragraph", p.isHeading && "is-heading", isSelected && "is-selected", playback?.line === i && "is-speaking"].filter(Boolean).join(" ")}
              >
                <div className="passage-main">
                  <button type="button" className="passage-text" aria-expanded={isSelected} onClick={() => setSelected(isSelected ? null : i)}>
                    <span className="print" dir="auto">{p.text}</span>
                    {glosses[i]
                      ? <span key={language} className="gloss ink" lang={htmlLang(language)} dir="auto">{glosses[i]}</span>
                      : translating ? <span className="gloss-blank" aria-hidden="true" /> : null}
                  </button>
                  {isSelected ? (
                    <div className="passage-actions">
                      <button type="button" className="text-button" disabled={asking} onClick={() => void ask("What does this line mean?", i, t("What does this line mean?"))}>{t("What does this mean?")}</button>
                    </div>
                  ) : null}
                </div>
                <div className="margin">{renderJottings(i)}</div>
              </div>
            );
          })}

          {translateError ? (
            <p className="correction page-error" role="alert">
              {t("Some lines weren’t translated.")} {translateError}{" "}
              <button type="button" className="text-button" onClick={() => void translate(passages, language)}>{t("Translate the rest")}</button>
            </p>
          ) : null}

          {footJottings ? <section className="foot" aria-label={t("About the whole page")}><h2>{t("About the whole page")}</h2>{footJottings}</section> : null}

          <section className="page-end" aria-label={t("Finished this page?")}>
            <h2>{remembering === "yes" ? t("On your shelf") : t("Finished this page?")}</h2>
            <p>
              {remembering === "yes"
                ? t("Kitab will ask you about it from time to time, so it stays with you.")
                : t("Keep it on your shelf and Kitab will ask you about it later, so it stays with you.")}
            </p>
            <BookPicker books={books} value={bookId} disabled={remembering === "saving"} onPick={chooseBook} onAdd={addBook} />
            <div className="actions">
              {remembering === "yes"
                ? <Link href="/shelf" className="button">{t("Go to your shelf")}</Link>
                : <button type="button" className="button" disabled={remembering === "saving"} onClick={() => void remember()}>{remembering === "saving" ? t("Saving…") : t("Remember this page")}</button>}
            </div>
            {rememberError ? <p className="correction" role="alert">{rememberError}</p> : null}
          </section>

          {photo ? (
            <details className="original">
              <summary>{t("Compare with your photo")}</summary>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={t("Your photo of the page")} />
            </details>
          ) : null}
        </main>
      ) : null}

      {stage === "ready" ? (
        <div className="dock">
          {talkAgent && recorder.state === "idle" ? (
            <button type="button" className="talk-button" onClick={() => { stopAudio(); setTalking(true); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="9" y="2.5" width="6" height="11.5" rx="3" fill="currentColor" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3.500M8.500 21.500h7" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" />
              </svg>
              <span className="talk-label">{t("Talk about this page")}</span>
            </button>
          ) : null}
          {dockError ? <p className="correction" role="alert">{dockError}</p> : null}
          {recorder.state === "idle" ? (
            <div className="dock-row">
              {untranslated
                ? <button type="button" className="button" onClick={() => void translate(passages, language)}>{t("Translate this page")}</button>
                : <button type="button" className="button" onClick={togglePlay}>{playLabel}</button>}
              <form onSubmit={onAskSubmit}>
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  aria-label={selected === null ? t("Ask about this page") : t("Ask about this line")}
                  placeholder={selected === null ? t("Ask about this page") : t("Ask about this line")}
                  enterKeyHint="send"
                />
                {question.trim()
                  ? <button type="submit" className="text-button" disabled={asking}>{t("Ask")}</button>
                  : <button type="button" className="text-button" disabled={asking} onClick={() => void record("question", selected)}>{t("Speak")}</button>}
              </form>
              <button type="button" className="text-button dock-note" onClick={() => void record("note", selected)}>{t("Record a note")}</button>
            </div>
          ) : (
            <div className="dock-row is-recording">
              <p role="status">
                {recorder.state === "saving"
                  ? t("Writing it down…")
                  : recorder.purpose === "note" ? t("Listening. Say your note.") : t("Listening. Ask in any language.")}
              </p>
              {recorder.state === "recording"
                ? <button type="button" className="button" onClick={() => recording.current?.stop()}>{recorder.purpose === "note" ? t("Stop and save") : t("Stop and ask")}</button>
                : null}
            </div>
          )}
        </div>
      ) : null}

      <audio ref={audioRef} onEnded={onAudioEnded} />
      <LanguageDialog open={picking} value={language} onPick={changeLanguage} onClose={() => setPicking(false)} />
      {changingVoice ? <VoiceDialog clip={voiceClip} onChange={changeVoice} onClose={() => setChangingVoice(false)} /> : null}
      {talking && talkAgent ? <TalkDialog agent={talkAgent} pageText={pageText} language={language} onClose={() => setTalking(false)} /> : null}
    </div>
  );
}
