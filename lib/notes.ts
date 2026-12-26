import { loadList, saveJson } from "@/lib/store";

/** `line` is the passage a note belongs to. Notes saved before lines existed have none. */
export type Note = { id: string; text: string; createdAt: string; lang: string; pageKey: string; line?: number | null };

const NOTES_KEY = "kitab.notes.v1";

export const loadNotes = () => loadList<Note>(NOTES_KEY);
export const saveNotes = (notes: Note[]) => saveJson(NOTES_KEY, notes);
