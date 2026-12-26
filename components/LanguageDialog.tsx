"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { LANGUAGES, htmlLang, type Lang } from "@/lib/languages";

type Props = { open: boolean; value: string; onPick: (code: string) => void; onClose: () => void; children?: ReactNode };

export function LanguageDialog({ open, value, onPick, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function group(title: string, languages: Lang[]) {
    return (
      <section>
        <h3>{title}</h3>
        <div className="language-grid">
          {languages.map((l) => (
            <button
              key={l.code}
              type="button"
              aria-pressed={l.code === value}
              onClick={() => {
                onPick(l.code);
                onClose();
              }}
            >
              <span className="ink" lang={htmlLang(l.code)}>{l.label}</span>
              <span className="language-name">{l.name}</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <dialog
      ref={ref}
      className="language-dialog"
      aria-labelledby="language-title"
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="language-body">
        <header>
          <h2 id="language-title">Which language do you think in?</h2>
          <button type="button" className="text-button" onClick={onClose}>Close</button>
        </header>
        {group("Read and listen", LANGUAGES.filter((l) => l.tts))}
        {group("Read only, no audio yet", LANGUAGES.filter((l) => !l.tts))}
        {children}
      </div>
    </dialog>
  );
}
