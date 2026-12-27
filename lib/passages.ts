export type Passage = { text: string; startsParagraph: boolean; isHeading: boolean };

// Short sentences are grouped so each passage makes sense alone. The upper bound
// stays under the 1000-character limit in /api/translate, which cuts off longer text.
const MIN_CHARS = 140;
const MAX_CHARS = 800;

function sentences(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(text), (s) => s.segment);
  }
  return text.match(/[^.!?।]+[.!?।]*["'”’)]*\s*/g) ?? [text];
}

function splitLong(text: string): string[] {
  const parts: string[] = [];
  let rest = text;
  while (rest.length > MAX_CHARS) {
    const space = rest.lastIndexOf(" ", MAX_CHARS);
    const cut = space > 0 ? space : MAX_CHARS;
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}

export function toPassages(pageText: string): Passage[] {
  const passages: Passage[] = [];
  for (const block of pageText.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const isHeading = /^\s*#{1,6}\s/.test(block);
    const text = block
      .replace(/^\s*#{1,6}\s+/, "")
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(/(\p{L})-\n(\p{Ll})/gu, "$1$2") // rejoin words hyphenated at a line end
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;

    const groups: string[] = [];
    let current = "";
    for (const sentence of sentences(text).flatMap(splitLong)) {
      if (current && current.length + sentence.length > MAX_CHARS) {
        groups.push(current);
        current = "";
      }
      current += sentence;
      if (current.length >= MIN_CHARS) {
        groups.push(current);
        current = "";
      }
    }
    if (current.trim()) groups.push(current);

    groups.forEach((g, i) => passages.push({ text: g.trim(), startsParagraph: i === 0, isHeading }));
  }
  return passages;
}

/** Drops a page number printed alone at the top or bottom, so it is not translated or read aloud. */
export function withoutPageNumber(text: string): string {
  return text.trim()
    .replace(/^[#*\s–—-]*\p{Nd}{1,4}[*\s–—-]*\n/u, "")
    .replace(/\n[#*\s–—-]*\p{Nd}{1,4}[*\s–—-]*$/u, "")
    .trim();
}
