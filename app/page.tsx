import Link from "next/link";

const STEPS = [
  {
    number: "01",
    title: "Snap a page",
    body: "Take a photo of a page from the physical book you are reading.",
  },
  {
    number: "02",
    title: "Pick a language",
    body: "Choose the language you want to hear the page in.",
  },
  {
    number: "03",
    title: "Listen or ask",
    body: "Hear it read aloud, then ask what a word or line means.",
  },
] as const;

const LANGUAGES = [
  "ગુજરાતી · Gujarati",
  "हिन्दी · Hindi",
  "தமிழ் · Tamil",
  "বাংলা · Bengali",
  "मराठी · Marathi",
] as const;

const SARVAM_PRODUCTS = [
  { name: "Document AI", role: "reads the page" },
  { name: "Mayura", role: "translates" },
  { name: "Bulbul", role: "speaks" },
  { name: "Saaras", role: "listens" },
  { name: "Sarvam 105B", role: "answers" },
] as const;

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col px-5 pb-16 pt-8 sm:px-8 sm:pt-10">
        <header className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="font-[family-name:var(--font-display)] text-[1.35rem] font-extrabold tracking-[-0.04em]"
            aria-label="Kitab home"
          >
            Kitab<span className="text-[var(--orange)]">.</span>
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-[rgba(255,155,87,0.28)] bg-[rgba(255,155,87,0.07)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#ffc093]">
            <span
              className="h-[7px] w-[7px] rounded-full bg-[var(--orange)]"
              style={{ animation: "pulse-dot 2.8s ease-out infinite" }}
              aria-hidden="true"
            />
            work in progress
          </span>
        </header>

        <section className="mx-auto flex max-w-[760px] flex-col items-center pb-16 pt-16 text-center sm:pb-20 sm:pt-24">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--orange)]">
            A reading companion
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-[clamp(3.4rem,14vw,6.5rem)] font-extrabold leading-[0.92] tracking-[-0.07em] text-[var(--text)]">
            Kitab<span className="text-[var(--orange)]">.</span>
          </h1>
          <p className="mt-7 max-w-[640px] text-[1.02rem] leading-8 text-[#c6ccdc] sm:text-[1.18rem]">
            Reads a page of a physical book out loud in the language you choose
            and answers questions about it.
          </p>

          <div className="mt-9 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <a
              href="https://github.com/TODO/kitab"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--orange)] bg-[var(--orange)] px-6 text-sm font-bold text-[#1f140d] transition hover:brightness-110"
            >
              GitHub
              <span aria-hidden="true">↗</span>
            </a>
            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Demo coming soon"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[rgba(255,255,255,0.03)] px-6 text-sm font-bold text-[var(--muted)] opacity-60"
            >
              Demo
              <span className="text-xs font-medium text-[var(--faint)]">
                (soon)
              </span>
            </button>
          </div>
        </section>

        <section aria-labelledby="how-it-works" className="py-4 sm:py-6">
          <div className="mb-7">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--orange)]">
              How it works
            </p>
            <h2
              id="how-it-works"
              className="font-[family-name:var(--font-display)] text-[clamp(1.7rem,5vw,2.6rem)] font-bold tracking-[-0.04em] text-[var(--text)]"
            >
              From page to voice.
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {STEPS.map((step) => (
              <article
                key={step.number}
                className="rounded-[22px] border border-[var(--line)] bg-[linear-gradient(145deg,rgba(23,34,72,0.84),rgba(15,23,51,0.76))] p-6"
              >
                <div className="mb-8 inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[rgba(255,155,87,0.35)] text-[13px] font-bold text-[var(--orange)]">
                  {step.number}
                </div>
                <h3 className="font-[family-name:var(--font-display)] text-[1.15rem] font-semibold tracking-[-0.02em] text-[var(--text)]">
                  {step.title}
                </h3>
                <p className="mt-2 text-[0.94rem] leading-7 text-[var(--muted)]">
                  {step.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="languages" className="py-14 sm:py-16">
          <div className="mb-6">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--orange)]">
              Language without limits
            </p>
            <h2
              id="languages"
              className="font-[family-name:var(--font-display)] text-[clamp(1.7rem,5vw,2.6rem)] font-bold tracking-[-0.04em] text-[var(--text)]"
            >
              Read in your language.
            </h2>
          </div>
          <div className="flex flex-wrap gap-2.5" aria-label="Supported languages">
            {LANGUAGES.map((language) => (
              <span
                key={language}
                className="rounded-full border border-[var(--line)] bg-[rgba(255,255,255,0.03)] px-4 py-2.5 text-sm text-[#dce0eb]"
              >
                {language}
              </span>
            ))}
            <span className="rounded-full border border-[rgba(255,155,87,0.28)] bg-[rgba(255,155,87,0.06)] px-4 py-2.5 text-sm text-[#ffc093]">
              And more to come
            </span>
          </div>
        </section>

        <section
          aria-labelledby="built-with-sarvam"
          className="rounded-[26px] border border-[var(--line)] bg-[linear-gradient(160deg,rgba(23,34,72,0.72),rgba(12,19,44,0.72))] px-5 py-7 sm:px-7 sm:py-8"
        >
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--orange)]">
                Built with Sarvam
              </p>
              <h2
                id="built-with-sarvam"
                className="font-[family-name:var(--font-display)] text-[1.6rem] font-bold tracking-[-0.03em] text-[var(--text)] sm:text-[2rem]"
              >
                Language tools, working together.
              </h2>
            </div>
            <p className="max-w-[340px] text-sm leading-7 text-[var(--muted)]">
              Each part of the reading flow is powered by a Sarvam product.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SARVAM_PRODUCTS.map((product) => (
              <div
                key={product.name}
                className="rounded-2xl border border-[var(--line)] bg-[rgba(255,255,255,0.02)] px-4 py-4"
              >
                <p className="font-[family-name:var(--font-display)] text-[0.98rem] font-semibold tracking-[-0.01em] text-[var(--text)]">
                  {product.name}
                </p>
                <p className="mt-1 text-[13px] leading-6 text-[var(--muted)]">
                  {product.role}
                </p>
              </div>
            ))}
          </div>
        </section>

        <footer className="mt-14 flex flex-col gap-4 border-t border-[var(--line)] pt-7 text-sm text-[var(--faint)] sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="font-[family-name:var(--font-display)] font-semibold text-[var(--text)]">
              Kitab
            </span>
            <span className="text-[var(--orange)]">.</span>{" "}
            <span className="text-[var(--muted)]">
              A work in progress for the Sarvam Year-End Hackathon 2026.
            </span>
          </p>
          <Link
            href="/read"
            className="inline-flex items-center gap-2 self-start text-[var(--muted)] underline decoration-[rgba(168,175,197,0.35)] underline-offset-4 transition hover:text-[var(--orange)] hover:decoration-[var(--orange)]"
          >
            Open the reader
            <span aria-hidden="true">→</span>
          </Link>
        </footer>
      </div>
    </main>
  );
}
