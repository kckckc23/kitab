"use client";

import { useEffect, useRef } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { VoicePicker } from "@/components/VoicePicker";

type Props = { clip: Blob | null; onChange: (clip: Blob | null) => void; onClose: () => void };

export function VoiceDialog({ clip, onChange, onClose }: Props) {
  const { t } = useLocale();
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  return (
    <dialog ref={ref} className="language-dialog" aria-labelledby="voice-title" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="language-body">
        <header>
          <h2 id="voice-title">{t("Hear it in a voice you love")}</h2>
          <button type="button" className="text-button" onClick={onClose}>{t("Close")}</button>
        </header>
        <VoicePicker clip={clip} onChange={onChange} />
      </div>
    </dialog>
  );
}
