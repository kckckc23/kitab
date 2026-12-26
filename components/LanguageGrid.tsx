import { useLocale } from "@/components/LocaleProvider";
import { LANGUAGES, htmlLang, type Lang } from "@/lib/languages";

type Props = { value: string; onPick: (code: string) => void };

/** Every language in its own script, grouped by whether Kitab can read it aloud. */
export function LanguageGrid({ value, onPick }: Props) {
  const { t } = useLocale();

  function group(title: string, languages: Lang[]) {
    return (
      <section>
        <h3>{title}</h3>
        <div className="language-grid">
          {languages.map((l) => (
            <button key={l.code} type="button" aria-pressed={l.code === value} onClick={() => onPick(l.code)}>
              <span className="ink" lang={htmlLang(l.code)}>{l.label}</span>
              <span className="language-name">{l.name}</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <>
      {group(t("Read and listen"), LANGUAGES.filter((l) => l.tts))}
      {group(t("Read only, no audio yet"), LANGUAGES.filter((l) => !l.tts))}
    </>
  );
}
