export type Lang = {
  code: string;
  /** The language's name in its own script. */
  label: string;
  name: string;
  /** Whether Kitab can read this language aloud. */
  tts: boolean;
};

export const LANGUAGES: Lang[] = [
  { code: "hi-IN", label: "हिन्दी", name: "Hindi", tts: true },
  { code: "bn-IN", label: "বাংলা", name: "Bengali", tts: true },
  { code: "ta-IN", label: "தமிழ்", name: "Tamil", tts: true },
  { code: "mr-IN", label: "मराठी", name: "Marathi", tts: true },
  { code: "gu-IN", label: "ગુજરાતી", name: "Gujarati", tts: true },
  { code: "te-IN", label: "తెలుగు", name: "Telugu", tts: true },
  { code: "kn-IN", label: "ಕನ್ನಡ", name: "Kannada", tts: true },
  { code: "ml-IN", label: "മലയാളം", name: "Malayalam", tts: true },
  { code: "pa-IN", label: "ਪੰਜਾਬੀ", name: "Punjabi", tts: true },
  { code: "od-IN", label: "ଓଡ଼ିଆ", name: "Odia", tts: true },
  { code: "ur-IN", label: "اردو", name: "Urdu", tts: false },
  { code: "as-IN", label: "অসমীয়া", name: "Assamese", tts: false },
  { code: "ne-IN", label: "नेपाली", name: "Nepali", tts: false },
  { code: "kok-IN", label: "कोंकणी", name: "Konkani", tts: false },
  { code: "ks-IN", label: "कॉशुर", name: "Kashmiri", tts: false },
  { code: "sd-IN", label: "سنڌي", name: "Sindhi", tts: false },
  { code: "sa-IN", label: "संस्कृतम्", name: "Sanskrit", tts: false },
  { code: "sat-IN", label: "ᱥᱟᱱᱛᱟᱲᱤ", name: "Santali", tts: false },
  { code: "mni-IN", label: "মৈতৈলোন্", name: "Manipuri", tts: false },
  { code: "brx-IN", label: "बड़ो", name: "Bodo", tts: false },
  { code: "mai-IN", label: "मैथिली", name: "Maithili", tts: false },
  { code: "doi-IN", label: "डोगरी", name: "Dogri", tts: false },
];

// Every language has a colour, shared by its thumb tab and the ground behind the book.
const COLORS = ["#ffb938", "#ff9db8", "#6fddb4", "#bba6ff", "#86c9ff"];

export function languageColor(code: string): string {
  return COLORS[Math.max(0, LANGUAGES.findIndex((l) => l.code === code)) % COLORS.length];
}

/** The chat models write the spoken languages well. For the rest, ask for English and translate. */
export function chatLanguage(lang: Lang): string {
  return lang.tts ? lang.name : "English";
}

/** A recorded voice can also read Assamese, which Kitab's own voices cannot. */
export function canSpeak(lang: Lang, usingRecordedVoice: boolean): boolean {
  return lang.tts || (usingRecordedVoice && lang.code === "as-IN");
}

export const DEFAULT_LANGUAGE = "hi-IN";
const LANGUAGE_KEY = "kitab.language.v1";

export function findLanguage(code: string): Lang {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

/** Sarvam uses "od" for Odia; browsers and screen readers expect "or". */
export function htmlLang(code: string): string {
  return code === "od-IN" ? "or-IN" : code;
}

export function loadLanguage(): string {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_KEY);
    return LANGUAGES.some((l) => l.code === saved) ? (saved as string) : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function saveLanguage(code: string) {
  try {
    window.localStorage.setItem(LANGUAGE_KEY, code);
  } catch {
    /* storage can be unavailable in private windows */
  }
}
