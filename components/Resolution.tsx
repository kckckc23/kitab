"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AddBook } from "@/components/AddBook";
import { BookSpines } from "@/components/BookSpines";
import { useLocale } from "@/components/LocaleProvider";
import { finishedFor, goalYear, lastSevenDays, loadGoal, saveGoal, type Book, type Goal } from "@/lib/books";

type Props = { books: Book[]; pagesIn: (bookId: string) => number; onBooks: (books: Book[]) => void };

/** The reader's goal for the year, the books they are reading and the days they read. */
export function Resolution({ books, pagesIn, onBooks }: Props) {
  const { locale, t } = useLocale();
  const [goal, setGoal] = useState<Goal | null>(null);
  const [editing, setEditing] = useState(false);
  const [count, setCount] = useState("12");
  const [week, setWeek] = useState<ReturnType<typeof lastSevenDays>>([]);

  useEffect(() => {
    const saved = loadGoal();
    setGoal(saved);
    if (saved) setCount(String(saved.count));
    setWeek(lastSevenDays());
  }, []);

  const year = goal?.year ?? goalYear();

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Goal = { year, count: Math.min(100, Math.max(1, Math.round(Number(count)) || 1)), setAt: goal?.setAt ?? Date.now() };
    setGoal(next);
    setCount(String(next.count));
    saveGoal(next);
    setEditing(false);
  }

  const setFinished = (id: string, finishedAt?: number) => onBooks(books.map((b) => (b.id === id ? { ...b, finishedAt } : b)));
  const done = goal ? finishedFor(goal, books).length : 0;

  return (
    <section className="resolution" aria-labelledby="resolution-title">
      <div className="resolution-goal">
        {goal && !editing ? (
          <>
            <h2 id="resolution-title">{t("{done} of {goal} books in {year}", { done, goal: goal.count, year })}</h2>
            <BookSpines done={done} goal={goal.count} />
            <button type="button" className="text-button" onClick={() => setEditing(true)}>{t("Change goal")}</button>
          </>
        ) : (
          <form onSubmit={submit}>
            <h2 id="resolution-title"><label htmlFor="goal-count">{t("How many books will you read in {year}?", { year })}</label></h2>
            <div className="goal-form">
              <input id="goal-count" type="number" inputMode="numeric" min={1} max={100} required value={count} onChange={(e) => setCount(e.target.value)} />
              <button type="submit" className="button">{t("Set my goal")}</button>
            </div>
          </form>
        )}
        <div className="week">
          <ol aria-hidden="true">
            {week.map(({ date, read }) => <li key={date.getDate()} className={read ? "is-read" : ""}>{date.toLocaleDateString(locale, { weekday: "narrow" })}</li>)}
          </ol>
          <p>{t("You read on {count} of the last 7 days.", { count: week.filter((d) => d.read).length })}</p>
        </div>
      </div>

      <div className="resolution-books">
        <h3>{t("Your books")}</h3>
        {books.length ? (
          <ul>
            {books.map((b) => {
              const pages = pagesIn(b.id);
              return (
                <li key={b.id}>
                  <strong dir="auto">{b.title}</strong>
                  <span>
                    {b.finishedAt ? `${t("Finished")} ${new Date(b.finishedAt).toLocaleDateString(locale, { day: "numeric", month: "short" })}`
                      : pages === 1 ? t("1 page saved") : t("{count} pages saved", { count: pages })}
                  </span>
                  {b.finishedAt
                    ? <button type="button" className="text-button" aria-label={`${t("Not finished yet")}: ${b.title}`} onClick={() => setFinished(b.id)}>{t("Not finished yet")}</button>
                    : <button type="button" className="text-button" aria-label={`${t("I finished it")}: ${b.title}`} onClick={() => setFinished(b.id, Date.now())}>{t("I finished it")}</button>}
                  <button type="button" className="text-button" aria-label={`${t("Remove")}: ${b.title}`} onClick={() => onBooks(books.filter((x) => x.id !== b.id))}>{t("Remove")}</button>
                </li>
              );
            })}
          </ul>
        ) : null}
        <AddBook onAdd={(book) => onBooks([...books, book])} />
      </div>
    </section>
  );
}
