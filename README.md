![Kitab: any book, in your language](public/banner.png)

# Kitab

Snap a page of any book and hear it in your language.

Kitab is a reading companion for people who read in a second language but think in their own. Point your phone at a page of a physical book and it reads that page out loud in the language you choose, shows the translation on screen, and answers questions about any word or line using only that page as its source.

## Why

Reading more books usually dies at the same place. The book is in English, the thinking happens in your own language, and there is nobody to ask when a sentence does not land. Audiobooks do not help with a physical book you already own, and translation apps break the flow because you have to leave the page.

## How it works

1. Take a photo of a page.
2. Document AI Parse turns the page into text, keeping the reading order.
3. Mayura / Sarvam-Translate translates it into the chosen Indian language, a passage at a time, and the translation appears under each line.
4. Bulbul speaks the translation passage by passage in a natural voice.
5. Tap a line and ask what it means. Sarvam 105B answers from that page only.
6. Prism checks whether the page can answer a question before the chat model runs.
7. Dictate turns a quick spoken thought into a clean note saved beside the line.

## Sarvam products used

- **Document AI (Parse)** - page photo to text
- **Mayura** - translation for the core 11 Indian languages
- **Sarvam-Translate** - translation for the wider 22-language set
- **Bulbul** - text to speech
- **Saaras** - speech to text for questions (planned in the reader flow)
- **Sarvam 105B** - grounded answers about the page
- **Prism** - decides whether a question can be answered from the page (gates the chat model)
- **Dictate** - spoken notes, cleaned into finished text

## Run locally

This repo is a Next.js (App Router, TypeScript, Tailwind) app.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the env file and add your Sarvam API key:

   ```bash
   cp .env.local.example .env.local
   ```

   Then set `SARVAM_API_KEY` in `.env.local`. The key is read only on the server (API routes) and is never sent to the browser.

3. Start the dev server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). The reader is at [http://localhost:3000/read](http://localhost:3000/read).

## Routes and Sarvam products

| Route | What it does | Sarvam product |
| --- | --- | --- |
| `/api/parse` | Accepts a page photo, submits it to Document AI Parse, polls the job, returns extracted text | Sarvam Document AI (Parse) |
| `/api/tts` | Accepts page text + language, generates speech, returns WAV audio | Sarvam Bulbul (Text to Speech) |
| `/api/translate` | Translates page text; uses Mayura for its 11 languages and Sarvam-Translate for the rest | Mayura / Sarvam-Translate |
| `/api/can-answer` | Checks whether a question can be answered from the page; returns yes/no + confidence | Sarvam Prism |
| `/api/ask` | Answers a question using only the page text (called only when Prism says the page covers it) | Sarvam 105B |
| `/api/note` | Accepts a short audio clip and returns cleaned, finished note text | Sarvam Dictate |

## Status

Day 1. Blueprint submitted. Building the reader next.

## Built for

Sarvam Year-End Hackathon 2026, Read More Books track.
