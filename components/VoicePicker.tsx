"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { messageOf } from "@/lib/api";
import { canRecord, startRecording, type Recording } from "@/lib/recording";
import { deleteVoiceClip, loadVoiceClip, loadVoiceName, saveVoiceClip, saveVoiceName } from "@/lib/voice-clip";

type Props = { clip: Blob | null; onChange: (clip: Blob | null) => void };

/** Lets a reader hear pages in their own voice, or that of someone who has agreed. */
export function VoicePicker({ clip, onChange }: Props) {
  const { t, tError } = useLocale();
  const [stage, setStage] = useState<"idle" | "setup" | "recording" | "saving">(clip ? "idle" : "setup");
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  // The recorder finishes later, so it reads the name from here.
  const nameRef = useRef("");
  const recording = useRef<Recording | null>(null);

  useEffect(() => () => recording.current?.stop(), []);

  async function record() {
    setError("");
    if (!canRecord()) { setError(t("This browser can’t record audio. Try Chrome or Safari.")); return; }
    try {
      recording.current = await startRecording({
        maxMs: 14_500,
        onDone: async (audio) => {
          setStage("saving");
          try {
            await saveVoiceClip(audio);
            saveVoiceName(nameRef.current.trim());
            onChange(loadVoiceClip());
            setStage("idle");
          } catch (e) {
            setError(tError(messageOf(e, "The recording could not be used. Try again.")));
            setStage("setup");
          }
        },
      });
      setStage("recording");
    } catch {
      setError(t("Kitab can’t use the microphone. Allow it in your browser’s site settings, then try again."));
    }
  }

  return (
    <section className="voice-picker">
      {clip && stage === "idle" ? (
        <p>
          {loadVoiceName() ? t("Voice: {name}", { name: loadVoiceName() }) : t("Your recorded voice.")}{" "}
          <button type="button" className="text-button" onClick={() => { deleteVoiceClip(); onChange(null); }}>{t("Delete it and use Kitab’s voice")}</button>
        </p>
      ) : null}
      {!clip && stage === "idle" ? (
        <p>
          {t("Kitab’s voice.")}{" "}
          <button type="button" className="text-button" onClick={() => setStage("setup")}>{t("Record a voice instead")}</button>
        </p>
      ) : null}
      {stage !== "idle" ? (
        <div className="voice-setup">
          <p>{t("Ask a parent, a grandparent or a friend to read a few lines. With their permission, Kitab reads your pages in their voice.")}</p>
          <p>{t("Read this aloud somewhere quiet:")}</p>
          <blockquote className="print">
            {t("Every evening after dinner we would sit together and read a few pages. Some stories made us laugh, some made us quiet, and we always wanted one more page.")}
          </blockquote>
          {stage === "setup" ? (
            <>
              <input className="voice-name" value={name} maxLength={40} onChange={(e) => { setName(e.target.value); nameRef.current = e.target.value; }} aria-label={t("Their name, such as Grandma")} placeholder={t("Their name, such as Grandma")} />
              <label className="voice-consent">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                {t("This is my voice, or the person speaking has agreed to this.")}
              </label>
              <p className="hint">{t("The recording stays on this device. It is sent to Sarvam only to read a line aloud.")}</p>
              <button type="button" className="button" disabled={!agreed} onClick={() => void record()}>{t("Start recording")}</button>
            </>
          ) : null}
          {stage === "recording" ? <button type="button" className="button" onClick={() => recording.current?.stop()}>{t("Stop and save")}</button> : null}
          {stage === "saving" ? <p role="status">{t("Saving…")}</p> : null}
        </div>
      ) : null}
      {error ? <p className="correction" role="alert">{error}</p> : null}
    </section>
  );
}
