"use client";

import { useState, type FormEvent } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { newBook, type Book } from "@/lib/books";

export function AddBook({ disabled, onAdd }: { disabled?: boolean; onAdd: (book: Book) => void }) {
  const { t } = useLocale();
  const [title, setTitle] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd(newBook(title.trim()));
    setTitle("");
  }

  return (
    <form className="add-book" onSubmit={submit}>
      <input value={title} maxLength={120} disabled={disabled} onChange={(e) => setTitle(e.target.value)} aria-label={t("Book title")} placeholder={t("Book title")} enterKeyHint="done" />
      <button type="submit" className="text-button" disabled={disabled || !title.trim()}>{t("Add a book")}</button>
    </form>
  );
}
