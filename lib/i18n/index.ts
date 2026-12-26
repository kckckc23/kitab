import { MESSAGES, type Dictionary, type Message } from "./messages";

export type { Message } from "./messages";

/** Languages the website itself is written in, separate from the language a page is read in. */
export const LOCALES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "bn", label: "বাংলা" },
  { code: "ta", label: "தமிழ்" },
  { code: "mr", label: "मराठी" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "te", label: "తెలుగు" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "ml", label: "മലയാളം" },
  { code: "pa", label: "ਪੰਜਾਬੀ" },
  { code: "or", label: "ଓଡ଼ିଆ" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

// Loaded only when chosen, so each visitor downloads one language at most.
const DICTIONARIES: Record<Exclude<Locale, "en">, () => Promise<{ default: Dictionary }>> = {
  hi: () => import("./hi"),
  bn: () => import("./bn"),
  ta: () => import("./ta"),
  mr: () => import("./mr"),
  gu: () => import("./gu"),
  te: () => import("./te"),
  kn: () => import("./kn"),
  ml: () => import("./ml"),
  pa: () => import("./pa"),
  or: () => import("./or"),
};

export async function loadDictionary(locale: Locale): Promise<Dictionary | null> {
  return locale === "en" ? null : (await DICTIONARIES[locale]()).default;
}

const LOCALE_KEY = "kitab.locale.v1";
const isLocale = (code: string | null | undefined): code is Locale => LOCALES.some((l) => l.code === code);

/** The visitor's earlier choice, or else the first language of their browser that Kitab has. */
export function detectLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(LOCALE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    /* storage can be unavailable in private windows */
  }
  return navigator.languages.map((l) => l.split("-")[0]).find(isLocale) ?? "en";
}

export function saveLocale(locale: Locale) {
  try {
    window.localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    /* the choice lasts for this visit only */
  }
}

/** Finds the translated message that best explains an English error. */
export function errorMessage(error: string): Message {
  const exact = MESSAGES.find((m) => m === error);
  if (exact) return exact;
  if (/no (readable )?text/i.test(error)) return "No text was found in this photo. Try again in better light, with the page filling the frame.";
  if (/speech|recorded/i.test(error)) return "No speech was heard. Try again, closer to the microphone.";
  if (/busy|requests/i.test(error)) return "Kitab is busy right now. Wait a minute, then try again.";
  return "Something went wrong. Try again.";
}
