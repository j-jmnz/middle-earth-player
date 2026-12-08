// When the first-launch sheet about the official pictures shows (ask-sheet.tsx). Pure, so official.test.ts reads it.

export type AskInput = {
  /** The stored answer was read. */
  loaded: boolean;
  answered: boolean;
  /** The folder was read, so the count is true. */
  scanned: boolean;
  /** The pictures the device still lacks. */
  wanted: number;
  onTable: boolean;
};

/** Once the answer and the folder are read, while there is no answer and a picture to fetch, and never over a game. */
export const officialAskShows = (input: AskInput): boolean => input.loaded && !input.answered && input.scanned && input.wanted > 0 && !input.onTable;
