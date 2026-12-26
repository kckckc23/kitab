"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { LanguageGrid } from "@/components/LanguageGrid";
import { useLocale } from "@/components/LocaleProvider";

type Props = { open: boolean; value: string; onPick: (code: string) => void; onClose: () => void; children?: ReactNode };

export function LanguageDialog({ open, value, onPick, onClose, children }: Props) {
  const { t } = useLocale();
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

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
          <h2 id="language-title">{t("Which language do you think in?")}</h2>
          <button type="button" className="text-button" onClick={onClose}>{t("Close")}</button>
        </header>
        <LanguageGrid value={value} onPick={(code) => { onPick(code); onClose(); }} />
        {children}
      </div>
    </dialog>
  );
}
