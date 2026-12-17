import { wordsNow, type Words } from "../../../ui/words";


/** The line that names the table the player decides at, with the other player when one sits ("Your decision at Passage Through Mirkwood, with Sam."). */
export const decisionLine = (scenario: string, other: string | null, w: Words = wordsNow()): string => w.onFrDecisionLine({ scenario, other });
export const goHint = (scenario: string, w: Words = wordsNow()): string => w.onFrGoHint({ scenario });
/** The All tables button: the count of the tables the list holds. */
export const allTablesLabel = (tables: number, w: Words = wordsNow()): string => w.onFrAllTablesLabel({ tables });
export const allTablesSpoken = (tables: number, w: Words = wordsNow()): string => w.onFrAllTablesSpoken({ tables });

/** The Scenarios tab's spoken name while tables wait: the count is part of the label, since the badge is not read on its own. */
export const tabLabel = (waiting: number, w: Words = wordsNow()): string => w.onFrTabLabel({ waiting });
export const pickHint = (scenario: string, w: Words = wordsNow()): string => w.onFrPickHint({ scenario });
export const pickNumber = (number: number, w: Words = wordsNow()): string => w.onFrPickNumber({ number });
export const pickSpoken = (scenario: string, number: number, w: Words = wordsNow()): string => w.onFrPickSpoken({ scenario, number });
