"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { LanguageDialog } from "@/components/LanguageDialog";
import { Mascot } from "@/components/Mascot";
import { PhotoButton } from "@/components/PhotoButton";
import { SAMPLE_PAGE, takeIncomingPhoto } from "@/lib/incoming-page";
import { DEFAULT_LANGUAGE, LANGUAGES, findLanguage, htmlLang, languageColor, loadLanguage, saveLanguage } from "@/lib/languages";
import { toPassages, type Passage } from "@/lib/passages";

/** `line` is the passage a note belongs to. Notes saved before lines existed have none. */
type Note = { id: string; text: string; createdAt: string; lang: string; pageKey: string; line?: number | null };
type Answer = { id: string; line: number | null; question: string; text: string | null; error?: boolean };
type Stage = "empty" | "reading" | "failed" | "ready";
type Recorder = "idle" | "recording" | "saving";
type Playback = { line: number; state: "loading" | "playing" | "paused" };

const NOTES_KEY = "kitab.notes.v1";
const TRANSLATE_WORKERS = 3;
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

function errMsg(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const r = payload as { error?: unknown; detail?: unknown; message?: unknown };
    for (const v of [r.error, r.detail, r.message]) if (typeof v === "string" && v.trim()) return v;
  }
  return fallback;
}

async function post<T>(url: string, body: FormData | object, fallback: string): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method: "POST",
    headers: isForm ? undefined : { "Content-Type": "application/json" },
    body: isForm ? body : JSON.stringify(body),
  });
  const payload = (await res.json().catch(() => null)) as T | null;
  if (!res.ok || !payload) throw new Error(errMsg(payload, fallback));
  return payload;
}

const messageOf = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function loadNotes(): Note[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(NOTES_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? (parsed as Note[]) : [];
  } catch {
    return [];
  }
}

export default function ReadPage() {
  const [stage, setStage] = useState<Stage>("empty");
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [readError, setReadError] = useState("");
  const [pageText, setPageText] = useState("");
  const [pageKey, setPageKey] = useState("");
  const [passages, setPassages] = useState<Passage[]>([]);

  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [picking, setPicking] = useState(false);
  const [glosses, setGlosses] = useState<Record<number, string>>({});
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState("");

  const [selected, setSelected] = useState<number | null>(null);
  const [playback, setPlayback] = useState<Playback | null>(null);
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [recorder, setRecorder] = useState<Recorder>("idle");
  const [dockError, setDockError] = useState("");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCache = useRef(new Map<string, Promise<string>>());
  const glossCache = useRef(new Map<string, string>());
  // Each run counter lets a late response notice that the reader has moved on.
  const pageRun = useRef(0);
  const translateRun = useRef(0);
  const playRun = useRef(0);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);

  const lang = findLanguage(language);
  const asking = answers.some((a) => a.text === null);

  useEffect(() => {
    const code = loadLanguage();
    setLanguage(code);
    setNotes(loadNotes());
    const incoming = takeIncomingPhoto();
    if (incoming) void readPhoto(incoming, code);
    // Runs once: picks up whatever the home screen handed over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => {
    const cache = audioCache.current;
    return () => {
      forgetAudio(cache);
      stream.current?.getTracks().forEach((t) => t.stop());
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
    setTranslating(false); setTranslateError(""); setDockError(""); setReadError("");
  }

  async function readPhoto(file: File, code: string) {
    clearPage();
    const run = pageRun.current;
    setPhoto({ file, url: URL.createObjectURL(file) });
    setStage("reading");
    try {
      const form = new FormData();
      form.append("file", file);
      const { text } = await post<{ text?: string }>("/api/parse", form, "This page could not be read. Check your connection and try again.");
      if (run !== pageRun.current) return;
      if (!text?.trim()) throw new Error("No text was found in this photo. Try again in better light, with the page filling the frame.");
      show(text.trim(), `${file.name}:${text.trim().slice(0, 48)}`, code);
    } catch (e) {
      if (run !== pageRun.current) return;
      setReadError(messageOf(e, "This page could not be read."));
      setStage("failed");
    }
  }

  function openText(text: string, key: string, code: string) {
    clearPage();
    setPhoto(null);
    show(text, key, code);
  }

  function show(text: string, key: string, code: string) {
    const next = toPassages(text);
    setPageText(text);
    setPageKey(key);
    setPassages(next);
    setStage("ready");
    void translate(next, code);
  }

  /* Translation */

  async function translate(lines: Passage[], code: string) {
    const run = ++translateRun.current;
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
          failure ||= messageOf(e, "The translation did not come through.");
        }
      }
    }
    await Promise.all(Array.from({ length: TRANSLATE_WORKERS }, worker));
    if (run !== translateRun.current) return;
    setTranslating(false);
    setTranslateError(failure);
  }

  function changeLanguage(code: string) {
    if (code === language) return;
    stopAudio();
    setDockError("");
    setLanguage(code);
    saveLanguage(code);
    if (passages.length) void translate(passages, code);
  }

  /* Listening */

  function audioFor(line: number, text: string): Promise<string> {
    const key = `${language}:${line}`;
    const cached = audioCache.current.get(key);
    if (cached) return cached;
    const url = (async () => {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, languageCode: language }),
      });
      if (!res.ok) throw new Error(errMsg(await res.json().catch(() => null), "The audio could not be made. Try again."));
      return URL.createObjectURL(await res.blob());
    })();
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
    if (!lang.tts) {
      const spoken = LANGUAGES.filter((l) => l.tts).map((l) => l.name);
      setDockError(`${lang.name} can’t be read aloud yet. Audio works in ${spoken.slice(0, -1).join(", ")} and ${spoken.at(-1)}.`);
      return;
    }
    const text = glosses[line];
    if (!text) {
      setPlayback(null);
      setDockError(translating ? "That line is still being translated. Try again in a moment." : "That line has no translation to read aloud.");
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
      setDockError(messageOf(e, "The audio could not be played."));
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

  async function ask(text: string, line: number | null) {
    const q = text.trim();
    if (!q || asking) return;
    const id = newId();
    const run = pageRun.current;
    const settle = (patch: Partial<Answer>) => {
      if (run !== pageRun.current) return;
      setAnswers((all) => all.map((a) => (a.id === id ? { ...a, ...patch } : a)));
      reveal(id);
    };
    setAnswers((all) => [...all, { id, line, question: q, text: null }]);
    setQuestion("");
    reveal(id);
    const body = {
      pageText,
      question: line === null ? q : `${q}\n\nThe question is about this line: "${passages[line].text}"`,
    };
    try {
      const gate = await post<{ canAnswer?: boolean; confidence?: number }>("/api/can-answer", body, "The question could not be checked. Try again.");
      if (!gate.canAnswer || (gate.confidence ?? 0) < 0.6) {
        settle({ text: "This page doesn’t say. Kitab only answers from the page in front of you." });
        return;
      }
      const { answer } = await post<{ answer?: string }>("/api/ask", body, "The answer did not come through. Try again.");
      if (!answer?.trim()) throw new Error("The answer came back empty. Try again.");
      settle({ text: answer.trim() });
    } catch (e) {
      settle({ text: messageOf(e, "The answer did not come through. Try again."), error: true });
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
    try { window.localStorage.setItem(NOTES_KEY, JSON.stringify(next)); } catch { /* kept for this visit only */ }
    setNotes(next);
  }

  async function startNote(line: number | null) {
    if (recorder !== "idle") return;
    setDockError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setDockError("This browser can’t record audio. Try Chrome or Safari.");
      return;
    }
    stopAudio();
    const noteLang = language;
    const notePage = pageKey;
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = mic;
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(mic, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      rec.onstop = () => {
        mic.getTracks().forEach((t) => t.stop());
        stream.current = null;
        void saveNote(new Blob(chunks, { type: rec.mimeType }), noteLang, notePage, line);
      };
      mediaRecorder.current = rec;
      rec.start();
      setRecorder("recording");
    } catch {
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      setDockError("Kitab can’t use the microphone. Allow it in your browser’s site settings, then try again.");
    }
  }

  function stopNote() {
    if (mediaRecorder.current?.state === "recording") {
      setRecorder("saving");
      mediaRecorder.current.stop();
    }
  }

  async function saveNote(audio: Blob, noteLang: string, notePage: string, line: number | null) {
    try {
      if (!audio.size) throw new Error("Nothing was recorded. Try again.");
      const form = new FormData();
      form.append("file", audio, audio.type.includes("mp4") ? "note.mp4" : "note.webm");
      form.append("languageCode", noteLang);
      const { text } = await post<{ text?: string }>("/api/note", form, "The note could not be saved. Try again.");
      if (!text?.trim()) throw new Error("No speech was heard. Try again, closer to the microphone.");
      const note: Note = { id: newId(), text: text.trim(), createdAt: new Date().toISOString(), lang: noteLang, pageKey: notePage, line };
      updateNotes((prev) => [note, ...prev]);
      reveal(note.id);
    } catch (e) {
      setDockError(messageOf(e, "The note could not be saved. Try again."));
    } finally {
      setRecorder("idle");
    }
  }

  /* Rendering */

  const pageNotes = notes.filter((n) => !n.pageKey || n.pageKey === pageKey);

  function renderNote(n: Note) {
    return (
      <div key={n.id} id={n.id} className="jotting">
        <p className="ink" lang={htmlLang(n.lang)} dir="auto">{n.text}</p>
        <p className="jotting-meta">
          {new Date(n.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
          <button type="button" className="text-button" onClick={() => updateNotes((prev) => prev.filter((x) => x.id !== n.id))} aria-label={`Delete note: ${n.text.slice(0, 40)}`}>
            Delete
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
            ? <p className="jotting-wait">Checking the page…</p>
            : <p className={a.error ? "correction" : "ink"} dir="auto">{a.text}</p>}
        </div>
      )),
      ...pageNotes.filter((n) => inLine(n.line)).map(renderNote),
    ];
    return items.length ? items : null;
  }

  const footJottings = stage === "ready" ? renderJottings(null) : null;
  const playLabel = playback?.state === "playing" ? "Pause" : playback?.state === "paused" ? "Resume" : playback ? "Loading…" : selected !== null ? "Play from here" : "Play page";

  return (
    <div className={`shell ${stage === "ready" ? "has-dock" : ""}`} style={{ "--tint": languageColor(language) } as CSSProperties}>
      <header className="masthead">
        <Link href="/" className="wordmark" aria-label="Kitab home"><Mascot />Kitab</Link>
        <div className="masthead-actions">
          <button type="button" className="language-button" onClick={() => setPicking(true)} aria-label={`Language: ${lang.name}. Change`}>
            <span lang={htmlLang(language)}>{lang.label}</span>
          </button>
          {stage === "ready" ? <PhotoButton className="masthead-link" onPick={(f) => void readPhoto(f, language)}>New page</PhotoButton> : null}
        </div>
      </header>

      {stage === "empty" ? (
        <main className="blank">
          <PhotoButton className="capture" onPick={(f) => void readPhoto(f, language)}>
            <span className="viewfinder" aria-hidden="true" />
            <strong>Photograph a page</strong>
            <span>Fill the frame with one page, in good light.</span>
          </PhotoButton>
          <div className="blank-copy">
            <h1>Which page are you on?</h1>
            <p>Kitab writes {lang.name} under every line{lang.tts ? " and reads it aloud" : ""}.</p>
            <button type="button" className="button button-quiet" onClick={() => openText(SAMPLE_PAGE, "sample", language)}>Try a sample page</button>
          </div>
          {notes.length ? <section className="foot" aria-label="Your notes"><h2>Your notes</h2>{notes.map(renderNote)}</section> : null}
        </main>
      ) : null}

      {photo && (stage === "reading" || stage === "failed") ? (
        <main className="developing">
          <div className={`photo ${stage === "reading" ? "is-reading" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt="Your photo of the page" />
          </div>
          {stage === "reading" ? (
            <div role="status">
              <h1>Reading your page</h1>
              <p>This usually takes a few seconds, and up to a minute for a full page.</p>
            </div>
          ) : (
            <div role="alert">
              <h1>This page didn’t come through</h1>
              <p className="correction">{readError}</p>
              <div className="actions">
                <button type="button" className="button" onClick={() => void readPhoto(photo.file, language)}>Try again</button>
                <PhotoButton className="text-button" onPick={(f) => void readPhoto(f, language)}>Use another photo</PhotoButton>
              </div>
            </div>
          )}
        </main>
      ) : null}

      {stage === "ready" ? (
        <main className="sheet reading">
          <h1 className="sr-only">Your page in {lang.name}</h1>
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
                      <button type="button" className="text-button" disabled={asking} onClick={() => void ask("What does this line mean?", i)}>What does this mean?</button>
                    </div>
                  ) : null}
                </div>
                <div className="margin">{renderJottings(i)}</div>
              </div>
            );
          })}

          {translateError ? (
            <p className="correction page-error" role="alert">
              Some lines weren’t translated. {translateError}{" "}
              <button type="button" className="text-button" onClick={() => void translate(passages, language)}>Translate the rest</button>
            </p>
          ) : null}

          {footJottings ? <section className="foot" aria-label="About the whole page"><h2>About the whole page</h2>{footJottings}</section> : null}

          {photo ? (
            <details className="original">
              <summary>Compare with your photo</summary>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="Your photo of the page" />
            </details>
          ) : null}
        </main>
      ) : null}

      {stage === "ready" ? (
        <div className="dock">
          {dockError ? <p className="correction" role="alert">{dockError}</p> : null}
          {recorder === "idle" ? (
            <div className="dock-row">
              <button type="button" className="button" onClick={togglePlay}>{playLabel}</button>
              <form onSubmit={onAskSubmit}>
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  aria-label={selected === null ? "Ask about this page" : "Ask about this line"}
                  placeholder={selected === null ? "Ask about this page" : "Ask about this line"}
                  enterKeyHint="send"
                />
                <button type="submit" className="text-button" disabled={asking || !question.trim()}>Ask</button>
              </form>
              <button type="button" className="text-button dock-note" onClick={() => void startNote(selected)}>Record a note</button>
            </div>
          ) : (
            <div className="dock-row is-recording">
              <p role="status">{recorder === "recording" ? "Listening. Say your note." : "Writing it down…"}</p>
              {recorder === "recording" ? <button type="button" className="button" onClick={stopNote}>Stop and save</button> : null}
            </div>
          )}
        </div>
      ) : null}

      <audio ref={audioRef} onEnded={onAudioEnded} />
      <LanguageDialog open={picking} value={language} onPick={changeLanguage} onClose={() => setPicking(false)} />
    </div>
  );
}
