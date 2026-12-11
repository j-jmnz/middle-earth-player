// How a dial panel's list lays out its lines (reading-panels.tsx, DialPanel). Pure, so a test reads it.

/** Whether a list's lines are sentences (each ends in a full stop, a question mark or an exclamation mark): they stand on a row each, where names run on joined by commas. */
export const isSentences = (lines: readonly string[]): boolean => lines.length > 0 && lines.every((line) => /[.!?]$/.test(line));
