// When the table decides whether to show Since your last move (docs/architecture.md, Online session, Since your last move). A visit is the time the table is in view. The decision is made once when the table is first live in a
// visit, and again when it is live after a real gap: a connection that was lost for `REAL_GAP_MS` or more, which is the player away and back (a short drop is not: its moves come live, as before). Every other time the table is
// live the log number shown just moves forward. Pure: the hook keeps the visit and tells this the time.
export const REAL_GAP_MS = 30_000;

export type Visit = { decided: boolean; lostAt: number | null };
export const FRESH_VISIT: Visit = { decided: false, lostAt: null };

/** What to do at this moment: decide whether to show the sheet, move the shown number forward, or wait for the table to be live. */
export type VisitStep = { visit: Visit; act: "decide" | "mark" | "wait" };

export function stepVisit(visit: Visit, live: boolean, now: number): VisitStep {
  if (!live) return { visit: visit.lostAt === null ? { ...visit, lostAt: now } : visit, act: "wait" };
  if (!visit.decided) return { visit: { decided: true, lostAt: null }, act: "decide" };
  if (visit.lostAt === null) return { visit, act: "mark" };
  return { visit: { decided: true, lostAt: null }, act: now - visit.lostAt >= REAL_GAP_MS ? "decide" : "mark" };
}
