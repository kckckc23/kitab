"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { LOCALES, type Locale } from "@/lib/i18n";

/** Changes the language of the website. Phones show only the globe. */
export function LocalePicker() {
  const { locale, setLocale, t } = useLocale();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const toggle = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(code: Locale) {
    setLocale(code);
    setOpen(false);
    toggle.current?.focus();
  }

  return (
    <div
      ref={root}
      className="locale-picker"
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      <button ref={toggle} type="button" className="locale-toggle" aria-expanded={open} aria-label={t("Website language")} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" />
        </svg>
        <span className="locale-current">{LOCALES.find((l) => l.code === locale)?.label}</span>
        <svg className="locale-chevron" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m2.500 4.500 3.500 3.500 3.500-3.500" />
        </svg>
      </button>
      {open ? (
        <div className="locale-menu" role="group" aria-label={t("Website language")}>
          {LOCALES.map((l) => (
            <button key={l.code} type="button" lang={l.code} aria-pressed={l.code === locale} onClick={() => pick(l.code)}>{l.label}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
