"use client";

import { AddBook } from "@/components/AddBook";
import { useLocale } from "@/components/LocaleProvider";
import type { Book } from "@/lib/books";

type Props = { books: Book[]; value: string | null; disabled: boolean; onPick: (id: string | null) => void; onAdd: (book: Book) => void };

/** Files a page under one of the reader's books. Picking the same book again clears it. */
export function BookPicker({ books, value, disabled, onPick, onAdd }: Props) {
  const { t } = useLocale();
  const choices = books.filter((b) => !b.finishedAt || b.id === value);
  return (
    <div className="book-picker" role="group" aria-labelledby="book-picker-title">
      <h3 id="book-picker-title">{t("Which book is this page from?")}</h3>
      {choices.length ? (
        <div className="book-choices">
          {choices.map((b) => (
            <button key={b.id} type="button" dir="auto" disabled={disabled} aria-pressed={b.id === value} onClick={() => onPick(b.id === value ? null : b.id)}>{b.title}</button>
          ))}
        </div>
      ) : null}
      <AddBook disabled={disabled} onAdd={onAdd} />
    </div>
  );
}
