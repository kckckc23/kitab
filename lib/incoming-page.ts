// Carries a page over to the reader: a photo or the sample from the home screen, or a page
// from the shelf. "voice" opens the voice recorder. A File cannot go in a URL, and module state survives client-side navigation.
export type IncomingPage = File | "voice" | { key: string; text: string };

let incoming: IncomingPage | null = null;

export function sendToReader(page: IncomingPage) {
  incoming = page;
}

export function takeIncomingPage(): IncomingPage | null {
  const page = incoming;
  incoming = null;
  return page;
}

// Rabindranath Tagore, Gitanjali 35 (his own English version, 1912). Public domain.
export const SAMPLE_KEY = "sample";
export const SAMPLE_PAGE = `Where the mind is without fear and the head is held high; where knowledge is free; where the world has not been broken up into fragments by narrow domestic walls;

Where words come out from the depth of truth; where tireless striving stretches its arms towards perfection;

Where the clear stream of reason has not lost its way into the dreary desert sand of dead habit;

Where the mind is led forward by thee into ever-widening thought and action—

Into that heaven of freedom, my Father, let my country awake.`;
