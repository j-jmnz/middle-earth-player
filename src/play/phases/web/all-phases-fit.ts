// The numbers of the rail's seven names (all-phases.tsx), pure so a test reads them in Node.

/** The room between two names, in points at Medium. */
export const PHASE_GAP = 14;
// Kept clear at each end of the rail, so the outer names never stand against the dials or the menu.
const END_ROOM = 8;

/** Whether a line `line` points wide fits a rail `rail` points wide at the UI scale. */
export function allPhasesFit(rail: number, line: number, scale: number): boolean {
  return line > 0 && line + 2 * END_ROOM * scale <= rail;
}

/** The index of the name with the most letters, the first of them on a tie. */
export function longestAt(names: readonly string[]): number {
  return names.reduce((best, name, at) => (name.length > (names[best]?.length ?? 0) ? at : best), 0);
}
