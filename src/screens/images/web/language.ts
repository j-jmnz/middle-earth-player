// The language pictures as the web app's other parts see them (docs/architecture.md, Web app): they are kept by their own queue (images/language/session.ts), not by this folder's controller, yet they are card pictures
// on the device, so the Storage totals count them and Remove all takes them. This file holds the three things those parts need and nothing of the queue; settings/store.canvaskit.ts binds the queue to it when the web app
// starts, so a test of the counts or of Remove (which load no queue) sees no language picture.
export type Languages = {
  /** The bytes of the language pictures on the device (Italian, Spanish, German). */
  bytes(): number;
  /** Calls the listener when they change; the function that stops it. */
  subscribe(listener: () => void): () => void;
  /** Deletes them all; resolves when they are gone. */
  remove(): Promise<void>;
};

let bound: Languages | null = null;
let stopForwarding: (() => void) | null = null;

// A page can subscribe before the web app's start binds the queue (a direct open of /settings/storage): the listeners wait here, are told once when the queue binds, and hear every later change.
const listeners = new Set<() => void>();
const notify = (): void => {
  for (const listener of [...listeners]) listener();
};

/** Starts reading the language queue: called once by the web app's start. */
export function bindLanguages(languages: Languages | null): void {
  stopForwarding?.();
  stopForwarding = null;
  bound = languages;
  if (languages) stopForwarding = languages.subscribe(notify);
  notify();
}

export const languageHeldBytes = (): number => bound?.bytes() ?? 0;
export const subscribeLanguages = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const removeLanguages = (): Promise<void> => bound?.remove() ?? Promise.resolve();
