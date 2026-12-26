import { loadJson, loadList, saveJson } from "@/lib/store";

export type Book = { id: string; title: string; finishedAt?: number };
export type Goal = { year: number; count: number; setAt: number };

const BOOKS_KEY = "kitab.books.v1";
const GOAL_KEY = "kitab.goal.v1";
const DAYS_KEY = "kitab.days.v1";
const LAST_BOOK_KEY = "kitab.lastBook.v1";

export const loadBooks = () => loadList<Book>(BOOKS_KEY);
export const saveBooks = (books: Book[]) => saveJson(BOOKS_KEY, books);

export const newBook = (title: string): Book => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title });

/** The book the reader last saved a page from, unless they have finished it. */
export function loadLastBook(books: Book[]): string | null {
  const id = loadJson<string>(LAST_BOOK_KEY);
  return books.some((b) => b.id === id && !b.finishedAt) ? id : null;
}
export const saveLastBook = (id: string | null) => saveJson(LAST_BOOK_KEY, id);

/** In December a resolution is for the year about to start. */
export function goalYear(now = new Date()): number {
  return now.getFullYear() + (now.getMonth() === 11 ? 1 : 0);
}

/** The current goal, or null once its year is over. */
export function loadGoal(): Goal | null {
  const goal = loadJson<Goal>(GOAL_KEY);
  return goal && goal.year >= new Date().getFullYear() ? goal : null;
}
export const saveGoal = (goal: Goal) => saveJson(GOAL_KEY, goal);

/** Books that count towards a goal: finished in its year, or earlier but after it was set. */
export function finishedFor(goal: Goal, books: Book[]): Book[] {
  const from = Math.min(goal.setAt, new Date(goal.year, 0, 1).getTime());
  return books.filter((b) => b.finishedAt !== undefined && b.finishedAt >= from);
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function logReadingDay() {
  const today = dayKey(new Date());
  const days = loadList<string>(DAYS_KEY);
  if (!days.includes(today)) saveJson(DAYS_KEY, [...days, today].slice(-60));
}

/** The last seven days, oldest first, and whether the reader read on each. */
export function lastSevenDays(): { date: Date; read: boolean }[] {
  const days = new Set(loadList<string>(DAYS_KEY));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + i);
    return { date, read: days.has(dayKey(date)) };
  });
}
