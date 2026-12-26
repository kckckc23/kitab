// Carries the photo chosen on the home screen over to the reader. A File cannot go
// in a URL, and module state survives client-side navigation.
let incoming: File | null = null;

export function sendToReader(photo: File) {
  incoming = photo;
}

export function takeIncomingPhoto(): File | null {
  const photo = incoming;
  incoming = null;
  return photo;
}

// Rabindranath Tagore, Gitanjali 35 (his own English version, 1912). Public domain.
export const SAMPLE_PAGE = `Where the mind is without fear and the head is held high; where knowledge is free; where the world has not been broken up into fragments by narrow domestic walls;

Where words come out from the depth of truth; where tireless striving stretches its arms towards perfection;

Where the clear stream of reason has not lost its way into the dreary desert sand of dead habit;

Where the mind is led forward by thee into ever-widening thought and action—

Into that heaven of freedom, my Father, let my country awake.`;
