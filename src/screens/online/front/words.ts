// The words of the Play online card, the list behind it and the two sheets it opens (docs/design-system.md, Online play, The front door; docs/plans/online-ux.md, 1). Plain strings and functions, so a test reads each one.

export const FRONT_TITLE = "Play online";
export const GO_TO_TABLE = "Go to the table";
export const OPEN_TABLE = "Open a table";
export const OPEN_TABLE_HINT = "Picks a scenario, then opens its briefing with Online chosen.";
export const JOIN_HINT = "Asks for a table code or an invite link.";
/** The card's muted line while the player has no table at all (and while signed out). */
export const FRONT_EMPTY = "No online tables yet. Open one, or join with a code.";
/** The card's muted line while tables exist and none waits for the player's decision. */
export const FRONT_NONE_WAITS = "No table waits for your decision.";

/** The line that names the table the player decides at, with the other player when one sits ("Your decision at Passage Through Mirkwood, with Sam."). */
export const decisionLine = (scenario: string, other: string | null): string => (other === null ? `Your decision at ${scenario}.` : `Your decision at ${scenario}, with ${other}.`);
export const goHint = (scenario: string): string => `Opens the table for ${scenario}`;
/** The All tables button: the count of the tables the list holds. */
export const allTablesLabel = (tables: number): string => `All tables · ${tables}`;
export const allTablesSpoken = (tables: number): string => `All tables, ${tables} ${tables === 1 ? "table" : "tables"}`;
export const ALL_TABLES_HINT = "Opens the list of your online tables.";

/** The Scenarios tab's spoken name while tables wait: the count is part of the label, since the badge is not read on its own. */
export const tabLabel = (waiting: number): string => (waiting === 0 ? "Scenarios" : `Scenarios, ${waiting === 1 ? "1 table waits" : `${waiting} tables wait`} for your decision`);

// The list behind All tables.
export const ALL_TABLES_TITLE = "All tables";
export const ALL_TABLES_BACK = "Scenarios";

// The scenario picker.
export const PICK_TITLE = "Open a table";
export const PICK_BODY = "Pick a scenario. Its briefing opens with Online chosen.";
export const PICK_SEARCH = "Search scenario or box";
export const PICK_NONE = "No scenario matches.";
export const PICK_CLOSE = "Close";
export const pickHint = (scenario: string): string => `Opens the briefing for ${scenario} with Online chosen`;
export const pickNumber = (number: number): string => `Scenario ${number}`;
export const pickSpoken = (scenario: string, number: number): string => `${scenario}, scenario ${number}`;
