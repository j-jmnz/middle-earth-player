// How much of the ground's colour `scrim` lays over the backdrop of a page of reading text (Screen, chrome-frame.tsx; docs/design-system.md, Backdrops). On the fog
// at 0.65 the brightest crest keeps bone, accent, muted and danger text at 4.5:1 or more on a phone and in a desktop window; on Mordor's pictures
// src/screens/art/backdrop-contrast.test.ts holds the same. A module of its own so a test reads it without the screen's native imports.
export const READING_SCRIM = 0.65;
