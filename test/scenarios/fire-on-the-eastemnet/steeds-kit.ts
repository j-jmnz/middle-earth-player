// Test helper. The steeds of Fire on the Eastemnet for a layout (test/harness/layout.ts, `modified`): a steed is a table modifier of the stat `steeds` held by the card, sourced by Wild Steeds.
export const WILD = "302052";
export const CAPTURED = "302053";
/** Wild Steeds and Captured Steeds in the staging area, as the Setup leaves them. */
export const OBJECTIVES = [WILD, CAPTURED];

/** `code` holds `amount` steeds (and, with `placed`, a card that prints Steeds X has placed them already, so the settle sweep adds none). */
export const held = (code: string, amount: number, placed = false) => ({ code, from: WILD, stats: [["steeds", amount], ...(placed ? ([["steedsPlaced", 1]] as const) : [])] as never });
