"use client";

import { useEffect, useRef, useState } from "react";
import { messageOf } from "@/lib/api";
import { canRecord, startRecording, type Recording } from "@/lib/recording";
import { deleteVoiceClip, loadVoiceClip, saveVoiceClip } from "@/lib/voice-clip";

type Props = { clip: Blob | null; onChange: (clip: Blob | null) => void };

/** Lets a reader hear pages in their own voice, or that of someone who has agreed. */
export function VoicePicker({ clip, onChange }: Props) {
  const [stage, setStage] = useState<"idle" | "setup" | "recording" | "saving">("idle");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const recording = useRef<Recording | null>(null);

  useEffect(() => () => recording.current?.stop(), []);

  async function record() {
    setError("");
    if (!canRecord()) { setError("This browser can’t record audio. Try Chrome or Safari."); return; }
    try {
      recording.current = await startRecording({
        maxMs: 14_500,
        onDone: async (audio) => {
          setStage("saving");
          try {
            await saveVoiceClip(audio);
            onChange(loadVoiceClip());
            setStage("idle");
          } catch (e) {
            setError(messageOf(e, "The recording could not be used. Try again."));
            setStage("setup");
          }
        },
      });
      setStage("recording");
    } catch {
      setError("Kitab can’t use the microphone. Allow it in your browser’s site settings, then try again.");
    }
  }

  return (
    <section className="voice-picker">
      <h3>Whose voice reads to you?</h3>
      {clip && stage === "idle" ? (
        <p>
          Your recorded voice.{" "}
          <button type="button" className="text-button" onClick={() => { deleteVoiceClip(); onChange(null); }}>Delete it and use Kitab’s voice</button>
        </p>
      ) : null}
      {!clip && stage === "idle" ? (
        <p>
          Kitab’s voice.{" "}
          <button type="button" className="text-button" onClick={() => setStage("setup")}>Record a voice instead</button>
        </p>
      ) : null}
      {stage !== "idle" ? (
        <div className="voice-setup">
          <p>Read this aloud somewhere quiet:</p>
          <blockquote className="print">
            Every evening after dinner we would sit together and read a few pages. Some stories made us laugh, some made us quiet, and we always wanted one more page.
          </blockquote>
          {stage === "setup" ? (
            <>
              <label className="voice-consent">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                This is my voice, or the person speaking has agreed to this.
              </label>
              <p className="hint">The recording stays on this device. It is sent to Sarvam only to read a line aloud.</p>
              <button type="button" className="button" disabled={!agreed} onClick={() => void record()}>Start recording</button>
            </>
          ) : null}
          {stage === "recording" ? <button type="button" className="button" onClick={() => recording.current?.stop()}>Stop and save</button> : null}
          {stage === "saving" ? <p role="status">Saving the voice…</p> : null}
        </div>
      ) : null}
      {error ? <p className="correction" role="alert">{error}</p> : null}
    </section>
  );
}
