"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Engine = "Mayura" | "Sarvam-Translate";
type Lang = { code: string; label: string; name: string; engine: Engine; tts: boolean };
type ParseRes = { text?: string; error?: string };
type CanAnswerRes = { canAnswer?: boolean; confidence?: number; error?: string };
type AskRes = { answer?: string; error?: string };
type NoteRes = { text?: string; error?: string };
type TranslateRes = { translatedText?: string; engine?: string; error?: string };
type Note = { id: string; text: string; createdAt: string; lang: string; pageKey: string };

const LANGUAGES: Lang[] = [
  { code: "hi-IN", label: "हिन्दी", name: "Hindi", engine: "Mayura", tts: true },
  { code: "bn-IN", label: "বাংলা", name: "Bengali", engine: "Mayura", tts: true },
  { code: "ta-IN", label: "தமிழ்", name: "Tamil", engine: "Mayura", tts: true },
  { code: "te-IN", label: "తెలుగు", name: "Telugu", engine: "Mayura", tts: false },
  { code: "mr-IN", label: "मराठी", name: "Marathi", engine: "Mayura", tts: true },
  { code: "gu-IN", label: "ગુજરાતી", name: "Gujarati", engine: "Mayura", tts: true },
  { code: "kn-IN", label: "ಕನ್ನಡ", name: "Kannada", engine: "Mayura", tts: false },
  { code: "ml-IN", label: "മലയാളം", name: "Malayalam", engine: "Mayura", tts: false },
  { code: "pa-IN", label: "ਪੰਜਾਬੀ", name: "Punjabi", engine: "Mayura", tts: false },
  { code: "od-IN", label: "ଓଡ଼ିଆ", name: "Odia", engine: "Mayura", tts: false },
  { code: "as-IN", label: "অসমীয়া", name: "Assamese", engine: "Sarvam-Translate", tts: false },
  { code: "ur-IN", label: "اردو", name: "Urdu", engine: "Sarvam-Translate", tts: false },
  { code: "ne-IN", label: "नेपाली", name: "Nepali", engine: "Sarvam-Translate", tts: false },
  { code: "kok-IN", label: "कोंकणी", name: "Konkani", engine: "Sarvam-Translate", tts: false },
  { code: "ks-IN", label: "कॉशुर", name: "Kashmiri", engine: "Sarvam-Translate", tts: false },
  { code: "sd-IN", label: "سنڌي", name: "Sindhi", engine: "Sarvam-Translate", tts: false },
  { code: "sa-IN", label: "संस्कृतम्", name: "Sanskrit", engine: "Sarvam-Translate", tts: false },
  { code: "sat-IN", label: "ᱥᱟᱱᱛᱟᱲᱤ", name: "Santali", engine: "Sarvam-Translate", tts: false },
  { code: "mni-IN", label: "মৈতৈলোন্", name: "Manipuri", engine: "Sarvam-Translate", tts: false },
  { code: "brx-IN", label: "बड़ो", name: "Bodo", engine: "Sarvam-Translate", tts: false },
  { code: "mai-IN", label: "मैथिली", name: "Maithili", engine: "Sarvam-Translate", tts: false },
  { code: "doi-IN", label: "डोगरी", name: "Dogri", engine: "Sarvam-Translate", tts: false },
];

const NOTES_KEY = "kitab.notes.v1";

function errMsg(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const r = payload as { error?: unknown; detail?: unknown; message?: unknown };
    if (typeof r.error === "string" && r.error.trim()) return r.error;
    if (typeof r.detail === "string" && r.detail.trim()) return r.detail;
    if (typeof r.message === "string" && r.message.trim()) return r.message;
  }
  return fallback;
}

function loadNotes(): Note[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Note[]) : [];
  } catch {
    return [];
  }
}

export default function ReadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pageText, setPageText] = useState("");
  const [language, setLanguage] = useState("hi-IN");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [askError, setAskError] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  const [notes, setNotes] = useState<Note[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [isSavingNote, setIsSavingNote] = useState(false);

  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateEngine, setTranslateEngine] = useState<string | null>(null);
  const [pageKey, setPageKey] = useState<string>("default");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => { setNotes(loadNotes()); }, []);
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, [previewUrl, audioUrl]);

  function persistNotes(updater: (prev: Note[]) => Note[]) {
    setNotes((prev) => {
      const next = updater(prev);
      try { window.localStorage.setItem(NOTES_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  function onFileChange(next: File | null) {
    setFile(next);
    setParseError(null); setTtsError(null); setStatusNote(null);
    setPageText(""); setAnswer(null); setAskError(null); setTranslatedText(null); setTranslateError(null);
    setAudioUrl((c) => { if (c) URL.revokeObjectURL(c); return null; });
    setPreviewUrl((c) => { if (c) URL.revokeObjectURL(c); return next ? URL.createObjectURL(next) : null; });
  }

  async function handleParse() {
    if (!file) { setParseError("Pick a page photo first."); return; }
    setIsParsing(true); setParseError(null); setTtsError(null); setStatusNote("Reading the page...");
    setAnswer(null); setAskError(null); setTranslatedText(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/parse", { method: "POST", body: fd });
      const payload = (await res.json().catch(() => null)) as ParseRes | null;
      if (!res.ok) throw new Error(errMsg(payload, "Could not read this page. Please try again."));
      const text = payload?.text?.trim() || "";
      if (!text) throw new Error("No text came back from the page. Try a clearer photo.");
      setPageText(text);
      setPageKey(`${file.name}:${text.slice(0, 48)}`);
      setStatusNote("Page ready.");
    } catch (e) {
      setParseError(e instanceof Error ? e.message : "Could not read this page.");
      setStatusNote(null);
    } finally { setIsParsing(false); }
  }

  async function handleSpeak() {
    const text = pageText.trim();
    if (!text) { setTtsError("Read a page first, then press play."); return; }
    const lang = LANGUAGES.find((l) => l.code === language);
    if (!lang?.tts) { setTtsError("Audio is available for Hindi, Bengali, Tamil, Marathi and Gujarati right now. Pick one of those to listen."); return; }
    setIsSpeaking(true); setTtsError(null);
    try {
      const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, languageCode: language }) });
      if (!res.ok) { const p = (await res.json().catch(() => null)) as unknown; throw new Error(errMsg(p, "Could not generate audio.")); }
      const blob = await res.blob();
      if (!blob.size) throw new Error("The audio came back empty. Please try again.");
      const url = URL.createObjectURL(blob);
      setAudioUrl((c) => { if (c) URL.revokeObjectURL(c); return url; });
      requestAnimationFrame(() => { const a = audioRef.current; if (a) { a.load(); void a.play().catch(() => undefined); } });
    } catch (e) { setTtsError(e instanceof Error ? e.message : "Could not generate audio."); }
    finally { setIsSpeaking(false); }
  }

  async function handleTranslate() {
    const text = pageText.trim();
    if (!text) { setTranslateError("Read a page first, then translate."); return; }
    setIsTranslating(true); setTranslateError(null); setTranslatedText(null); setTranslateEngine(null);
    try {
      const res = await fetch("/api/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, targetLanguage: language, sourceLanguage: "auto" }) });
      const payload = (await res.json().catch(() => null)) as TranslateRes | null;
      if (!res.ok) throw new Error(errMsg(payload, "Could not translate this page."));
      setTranslatedText(payload?.translatedText?.trim() || "");
      setTranslateEngine(payload?.engine || null);
    } catch (e) { setTranslateError(e instanceof Error ? e.message : "Could not translate this page."); }
    finally { setIsTranslating(false); }
  }

  async function handleAsk() {
    const q = question.trim();
    if (!pageText.trim()) { setAskError("Read a page first, then ask about it."); return; }
    if (!q) { setAskError("Type a question about this page."); return; }
    setIsAsking(true); setAskError(null); setAnswer(null);
    try {
      const gateRes = await fetch("/api/can-answer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pageText, question: q }) });
      const gate = (await gateRes.json().catch(() => null)) as CanAnswerRes | null;
      if (!gateRes.ok) throw new Error(errMsg(gate, "Could not check this question."));
      const confidence = typeof gate?.confidence === "number" ? gate.confidence : 0;
      if (!gate?.canAnswer || confidence < 0.6) {
        setAnswer("This page does not seem to cover that.");
        return;
      }
      const askRes = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pageText, question: q }) });
      const askPayload = (await askRes.json().catch(() => null)) as AskRes | null;
      if (!askRes.ok) throw new Error(errMsg(askPayload, "Could not answer this question."));
      setAnswer(askPayload?.answer?.trim() || "No answer came back.");
    } catch (e) { setAskError(e instanceof Error ? e.message : "Could not answer this question."); }
    finally { setIsAsking(false); }
  }

  async function startNote() {
    setNoteError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNoteError("Audio recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunksRef.current.push(ev.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        if (!blob.size) { setNoteError("No audio was captured. Try again."); return; }
        setIsSavingNote(true);
        try {
          const fd = new FormData();
          fd.append("file", blob, "note.webm");
          fd.append("languageCode", language);
          const res = await fetch("/api/note", { method: "POST", body: fd });
          const payload = (await res.json().catch(() => null)) as NoteRes | null;
          if (!res.ok) throw new Error(errMsg(payload, "Could not save this note."));
          const text = payload?.text?.trim();
          if (!text) throw new Error("No note text came back.");
          const note: Note = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, text, createdAt: new Date().toISOString(), lang: language, pageKey };
          persistNotes((prev) => [note, ...prev]);
        } catch (e) { setNoteError(e instanceof Error ? e.message : "Could not save this note."); }
        finally { setIsSavingNote(false); }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setNoteError("Microphone access was denied or unavailable.");
    }
  }

  function stopNote() {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    setIsRecording(false);
  }

  function deleteNote(id: string) { persistNotes((prev) => prev.filter((n) => n.id !== id)); }

  const selectedLanguage = LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0];
  const pageNotes = notes.filter((n) => !n.pageKey || n.pageKey === pageKey || pageKey === "default");

  return (
    <main className="min-h-screen">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col px-5 pb-16 pt-8 sm:px-8 sm:pt-10">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="font-[family-name:var(--font-display)] text-[1.35rem] font-extrabold tracking-[-0.04em]" aria-label="Kitab home">
            Kitab<span className="text-[var(--orange)]">.</span>
          </Link>
          <Link href="/" className="text-sm text-[var(--muted)] underline decoration-[rgba(168,175,197,0.35)] underline-offset-4 transition hover:text-[var(--orange)]">Back home</Link>
        </header>

        <div className="max-w-[760px] pb-8 pt-10 sm:pt-14">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--orange)]">The reader</p>
          <h1 className="font-[family-name:var(--font-display)] text-[clamp(2rem,7vw,3.4rem)] font-bold leading-[1.05] tracking-[-0.05em] text-[var(--text)]">Bring a page to life.</h1>
          <p className="mt-4 max-w-[640px] text-[1rem] leading-8 text-[var(--muted)]">Snap a page, pick a language, hear it read aloud, ask about a line, or save a spoken note.</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <section className="rounded-[24px] border border-[var(--line)] bg-[linear-gradient(160deg,rgba(23,34,72,0.82),rgba(14,22,49,0.8))] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(255,155,87,0.35)] text-xs font-bold text-[var(--orange)]">1</span>
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.02em]">Snap a page</h2>
            </div>
            <p className="mt-4 text-sm leading-7 text-[var(--muted)]">Use your camera or pick a photo. A clear, well-lit page works best.</p>
            <label className="mt-5 flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-[20px] border border-dashed border-[rgba(190,201,237,0.26)] bg-[rgba(255,255,255,0.02)] px-5 py-6 text-center transition hover:border-[rgba(255,155,87,0.45)] hover:bg-[rgba(255,155,87,0.04)]">
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onFileChange(e.target.files?.[0] ?? null)} />
              {previewUrl ? (
                <div className="w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Selected page preview" className="mx-auto max-h-[320px] w-auto rounded-xl border border-[var(--line)] object-contain" />
                  <p className="mt-4 text-sm text-[var(--muted)]">{file?.name ?? "Page selected"} · tap to change</p>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[rgba(255,155,87,0.1)] text-2xl text-[var(--orange)]">⌾</span>
                  <span className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text)]">Take a photo or choose a file</span>
                  <span className="mt-2 text-sm text-[var(--muted)]">JPG, PNG, HEIC</span>
                </div>
              )}
            </label>
            <button type="button" onClick={handleParse} disabled={isParsing || !file} className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-[var(--orange)] bg-[var(--orange)] px-5 text-sm font-bold text-[#1f140d] transition hover:brightness-110 disabled:border-[var(--line)] disabled:bg-[rgba(255,255,255,0.04)] disabled:text-[var(--faint)] disabled:opacity-70 sm:w-auto">
              {isParsing ? "Reading page..." : "Read this page"}
            </button>
            {statusNote ? <p className="mt-4 text-sm text-[#c9d1e3]" aria-live="polite">{statusNote}</p> : null}
            {parseError ? <p className="mt-4 rounded-xl border border-[rgba(255,138,138,0.28)] bg-[rgba(255,138,138,0.08)] px-4 py-3 text-sm leading-6 text-[#ffb8b8]" role="alert">{parseError}</p> : null}
          </section>

          <section className="rounded-[24px] border border-[var(--line)] bg-[linear-gradient(160deg,rgba(23,34,72,0.82),rgba(14,22,49,0.8))] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(255,155,87,0.35)] text-xs font-bold text-[var(--orange)]">2</span>
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.02em]">Pick a language</h2>
            </div>
            <p className="mt-4 text-sm leading-7 text-[var(--muted)]">22 Indian languages. The chip shows which translation engine runs for it.</p>
            <div className="mt-5 flex flex-wrap gap-2" aria-label="Choose a language">
              {LANGUAGES.map((l) => {
                const active = l.code === language;
                return (
                  <button key={l.code} type="button" onClick={() => setLanguage(l.code)} aria-pressed={active} className={["rounded-full border px-3 py-2 text-[13px] transition", active ? "border-[rgba(255,155,87,0.55)] bg-[rgba(255,155,87,0.14)] text-[#ffd2b3]" : "border-[var(--line)] bg-[rgba(255,255,255,0.03)] text-[#dce0eb] hover:border-[rgba(255,155,87,0.28)]"].join(" ")}>
                    <span className="font-medium">{l.label}</span>
                    <span className="ml-1.5 opacity-70">{l.name}</span>
                    <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] ${l.engine === "Mayura" ? "bg-[rgba(255,155,87,0.16)] text-[#ffbf8f]" : "bg-[rgba(140,160,255,0.14)] text-[#c7d2ff]"}`}>{l.engine === "Mayura" ? "Mayura" : "ST"}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-[var(--faint)]"><span className="text-[#ffbf8f]">Mayura</span> = 11 languages. <span className="text-[#c7d2ff]">ST</span> = Sarvam-Translate for the rest.</p>

            <div className="mt-8 flex items-center gap-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(255,155,87,0.35)] text-xs font-bold text-[var(--orange)]">3</span>
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-[-0.02em]">Listen &amp; translate</h2>
            </div>
            <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
              Hear the page in <span className="text-[var(--text)]">{selectedLanguage.name}</span>{selectedLanguage.tts ? "" : " (translation available; audio coming for this language)"}.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={handleSpeak} disabled={isSpeaking || !pageText.trim()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[rgba(255,155,87,0.45)] bg-[rgba(255,155,87,0.1)] px-5 text-sm font-bold text-[#ffd2b3] transition hover:bg-[rgba(255,155,87,0.16)] disabled:border-[var(--line)] disabled:bg-[rgba(255,255,255,0.03)] disabled:text-[var(--faint)] disabled:opacity-70">
                <span aria-hidden="true">{isSpeaking ? "…" : "▶"}</span>{isSpeaking ? "Making audio..." : "Play this page"}
              </button>
              <button type="button" onClick={handleTranslate} disabled={isTranslating || !pageText.trim()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[rgba(255,255,255,0.04)] px-5 text-sm font-bold text-[#dce0eb] transition hover:border-[rgba(255,155,87,0.28)] disabled:text-[var(--faint)] disabled:opacity-70">
                {isTranslating ? "Translating..." : `Translate to ${selectedLanguage.name}`}
              </button>
            </div>
            {ttsError ? <p className="mt-4 rounded-xl border border-[rgba(255,138,138,0.28)] bg-[rgba(255,138,138,0.08)] px-4 py-3 text-sm leading-6 text-[#ffb8b8]" role="alert">{ttsError}</p> : null}
            {translateError ? <p className="mt-4 rounded-xl border border-[rgba(255,138,138,0.28)] bg-[rgba(255,138,138,0.08)] px-4 py-3 text-sm leading-6 text-[#ffb8b8]" role="alert">{translateError}</p> : null}
            <div className="mt-5 rounded-2xl border border-[var(--line)] bg-[rgba(8,13,31,0.35)] p-4">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--faint)]">Audio</p>
              <audio ref={audioRef} controls preload="none" src={audioUrl ?? undefined} className="w-full">Your browser does not support audio playback.</audio>
            </div>
            {translatedText ? (
              <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[rgba(8,13,31,0.35)] p-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--faint)]">Translation</p>
                  {translateEngine ? <span className="text-[11px] text-[var(--muted)]">via {translateEngine}</span> : null}
                </div>
                <p className="whitespace-pre-wrap text-[15px] leading-8 text-[#dce1ef]">{translatedText}</p>
              </div>
            ) : null}
          </section>
        </div>

        <section className="mt-5 rounded-[24px] border border-[var(--line)] bg-[linear-gradient(160deg,rgba(23,34,72,0.72),rgba(14,22,49,0.72))] p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--orange)]">Page text</p>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.02em]">What Kitab read</h2>
            </div>
            <p className="text-sm text-[var(--faint)]">{pageText ? `${pageText.length} characters` : "Nothing yet"}</p>
          </div>
          <div className="mt-5 min-h-[160px] rounded-2xl border border-[var(--line)] bg-[rgba(8,13,31,0.38)] px-4 py-4 sm:px-5">
            {pageText ? <p className="whitespace-pre-wrap text-[15px] leading-8 text-[#dce1ef]">{pageText}</p> : <p className="text-[15px] leading-8 text-[var(--faint)]">The text from your page will appear here after you snap and read it.</p>}
          </div>
        </section>

        <section className="mt-5 rounded-[24px] border border-[var(--line)] bg-[linear-gradient(160deg,rgba(23,34,72,0.72),rgba(14,22,49,0.72))] p-5 sm:p-6">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--orange)]">Ask about this page</p>
          <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-[-0.02em]">What does a line mean?</h2>
          <p className="mt-3 text-sm leading-7 text-[var(--muted)]">Ask a question. Prism checks the page first; Sarvam 105B answers only when the page covers it. Or hold <span className="text-[var(--text)]">Note</span> to save a spoken thought.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void handleAsk(); }} placeholder="e.g. What does this paragraph mean?" className="min-h-12 flex-1 rounded-xl border border-[var(--line)] bg-[rgba(8,13,31,0.45)] px-4 text-sm text-[var(--text)] placeholder:text-[var(--faint)]" />
            <button type="button" onClick={handleAsk} disabled={isAsking || !pageText.trim()} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--orange)] bg-[var(--orange)] px-5 text-sm font-bold text-[#1f140d] transition hover:brightness-110 disabled:border-[var(--line)] disabled:bg-[rgba(255,255,255,0.04)] disabled:text-[var(--faint)] disabled:opacity-70">
              {isAsking ? "Checking..." : "Ask"}
            </button>
            <button type="button" onPointerDown={startNote} onPointerUp={stopNote} onPointerLeave={() => { if (isRecording) stopNote(); }} disabled={isSavingNote} className={["inline-flex min-h-12 items-center justify-center rounded-xl border px-5 text-sm font-bold transition select-none", isRecording ? "border-[#ff8a8a] bg-[rgba(255,138,138,0.16)] text-[#ffb8b8]" : "border-[rgba(255,155,87,0.45)] bg-[rgba(255,155,87,0.1)] text-[#ffd2b3] hover:bg-[rgba(255,155,87,0.16)]", isSavingNote ? "opacity-70" : ""].join(" ")}>
              {isSavingNote ? "Saving..." : isRecording ? "Recording… release" : "Hold to note"}
            </button>
          </div>
          {askError ? <p className="mt-4 rounded-xl border border-[rgba(255,138,138,0.28)] bg-[rgba(255,138,138,0.08)] px-4 py-3 text-sm leading-6 text-[#ffb8b8]" role="alert">{askError}</p> : null}
          {answer ? <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[rgba(8,13,31,0.38)] px-4 py-4"><p className="whitespace-pre-wrap text-[15px] leading-8 text-[#dce1ef]">{answer}</p></div> : null}
          {noteError ? <p className="mt-4 rounded-xl border border-[rgba(255,138,138,0.28)] bg-[rgba(255,138,138,0.08)] px-4 py-3 text-sm leading-6 text-[#ffb8b8]" role="alert">{noteError}</p> : null}
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--faint)]">Notes on this device</p>
              <p className="text-xs text-[var(--faint)]">{pageNotes.length ? `${pageNotes.length} saved` : "None yet"}</p>
            </div>
            <div className="space-y-3">
              {pageNotes.length === 0 ? (
                <p className="text-sm leading-7 text-[var(--faint)]">Hold “Note”, speak in Hinglish or {selectedLanguage.name}, and release. The cleaned text will appear here.</p>
              ) : (
                pageNotes.map((n) => (
                  <div key={n.id} className="rounded-2xl border border-[var(--line)] bg-[rgba(8,13,31,0.38)] px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="whitespace-pre-wrap text-[14px] leading-7 text-[#dce1ef]">{n.text}</p>
                      <button type="button" onClick={() => deleteNote(n.id)} className="shrink-0 text-xs text-[var(--faint)] underline decoration-[rgba(168,175,197,0.3)] underline-offset-4 hover:text-[#ffb8b8]" aria-label="Delete note">Delete</button>
                    </div>
                    <p className="mt-2 text-[11px] text-[var(--faint)]">{new Date(n.createdAt).toLocaleString()} · {n.lang}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <p className="mt-6 text-xs leading-6 text-[var(--faint)]">
          Powered by Sarvam Document AI, Bulbul, Mayura, Sarvam-Translate, Prism, Sarvam 105B, and Dictate. The API key stays on the server.
        </p>
      </div>
    </main>
  );
}
