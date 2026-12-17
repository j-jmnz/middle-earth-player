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

/** Starts reading the language queue: called once by the web app's start. */
export function bindLanguages(languages: Languages | null): void {
  bound = languages;
}

export const languageHeldBytes = (): number => bound?.bytes() ?? 0;
export const subscribeLanguages = (listener: () => void): (() => void) => bound?.subscribe(listener) ?? (() => undefined);
export const removeLanguages = (): Promise<void> => bound?.remove() ?? Promise.resolve();
