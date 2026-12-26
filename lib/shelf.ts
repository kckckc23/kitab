import { post } from "@/lib/api";
import { loadList, saveJson } from "@/lib/store";

export type Card = { question: string; answer: string; dueAt: number; step: number };
/** Translated passages by language code, then by passage number. */
export type Translations = Record<string, Record<number, string>>;
export type ShelfPage = {
  key: string; text: string; savedAt: number; lang: string; vector: number[]; cards: Card[];
  bookId?: string | null; translations?: Translations;
};

const SHELF_KEY = "kitab.shelf.v1";
const DAY = 24 * 60 * 60 * 1000;
// Each time an answer is remembered, the next check waits longer.
const GAPS_IN_DAYS = [1, 3, 7, 16, 35];

export const loadShelf = () => loadList<ShelfPage>(SHELF_KEY);
export const saveShelf = (pages: ShelfPage[]) => saveJson(SHELF_KEY, pages);

/** Changes a page that is already on the shelf. Does nothing for any other page. */
export function updatePage(key: string, change: Partial<ShelfPage>) {
  const pages = loadShelf();
  if (pages.some((p) => p.key === key)) saveShelf(pages.map((p) => (p.key === key ? { ...p, ...change } : p)));
}

/** Saves a page with its search vector and recall questions. */
export async function rememberPage(page: { key: string; text: string; lang: string; bookId: string | null; questionLanguage: string }): Promise<void> {
  const [{ vector }, { cards }] = await Promise.all([
    post<{ vector: number[] }>("/api/embed", { text: page.text, kind: "page" }, "This page could not be saved. Try again."),
    post<{ cards: { question: string; answer: string }[] }>(
      "/api/recall",
      { text: page.text, language: page.questionLanguage },
      "The questions could not be written. Try again.",
    ),
  ]);
  const now = Date.now();
  const saved: ShelfPage = {
    key: page.key, text: page.text, lang: page.lang, bookId: page.bookId, savedAt: now, vector,
    cards: cards.map((c) => ({ ...c, dueAt: now, step: 0 })),
  };
  if (!saveShelf([saved, ...loadShelf().filter((p) => p.key !== page.key)])) {
    throw new Error("Your shelf is full on this device. Remove a page, then try again.");
  }
}

export function reviewCard(card: Card, remembered: boolean): Card {
  if (!remembered) return { ...card, step: 0, dueAt: Date.now() + DAY };
  const gap = GAPS_IN_DAYS[Math.min(card.step, GAPS_IN_DAYS.length - 1)];
  return { ...card, step: card.step + 1, dueAt: Date.now() + gap * DAY };
}

/** Pages closest in meaning first. Vectors have length 1, so the dot product is the similarity. */
export function rankPages(pages: ShelfPage[], query: number[]): ShelfPage[] {
  const score = (p: ShelfPage) => p.vector.reduce((sum, n, i) => sum + n * (query[i] ?? 0), 0);
  return pages.map((p) => [score(p), p] as const).sort((a, b) => b[0] - a[0]).map(([, p]) => p);
}
