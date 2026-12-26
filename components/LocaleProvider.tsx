"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { detectLocale, errorMessage, loadDictionary, saveLocale, type Locale, type Message } from "@/lib/i18n";
import type { Dictionary } from "@/lib/i18n/messages";
import type { Lang } from "@/lib/languages";

type Vars = Record<string, string | number>;
type LocaleValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** Translates a message and fills in its {placeholders}. */
  t: (message: Message, vars?: Vars) => string;
  /** Translates an error. In English it stays exactly as reported. */
  tError: (error: string) => string;
  /** A language's name: "Hindi" in English, its own script everywhere else. */
  nameOf: (lang: Lang) => string;
};

const LocaleContext = createContext<LocaleValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [{ locale, dictionary }, setCurrent] = useState<{ locale: Locale; dictionary: Dictionary | null }>({ locale: "en", dictionary: null });
  const latest = useRef<Locale>("en");

  const show = useCallback(async (next: Locale) => {
    latest.current = next;
    try {
      const loaded = await loadDictionary(next);
      if (latest.current !== next) return; // another language was picked meanwhile
      setCurrent({ locale: next, dictionary: loaded });
      document.documentElement.lang = next;
    } catch {
      /* offline: keep the language already on screen */
    }
  }, []);

  useEffect(() => { void show(detectLocale()); }, [show]);

  const value = useMemo<LocaleValue>(() => {
    const t = (message: Message, vars: Vars = {}) =>
      (dictionary?.[message] ?? message).replace(/\{(\w+)\}/g, (all, name: string) => String(vars[name] ?? all));
    return {
      locale,
      setLocale: (next) => { saveLocale(next); void show(next); },
      t,
      tError: (error) => (locale === "en" ? error : t(errorMessage(error))),
      nameOf: (lang) => (locale === "en" ? lang.name : lang.label),
    };
  }, [locale, dictionary, show]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleValue {
  const value = useContext(LocaleContext);
  if (!value) throw new Error("useLocale needs a LocaleProvider above it.");
  return value;
}
