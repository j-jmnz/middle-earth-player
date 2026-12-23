// What a share card and its copy text say (leaf of src/campaign/feats/share). The caller (a screen, the server) turns a feat or a printed
// achievement and its run into `ShareFields` in plain words, so this folder needs no catalogue. A printed achievement is never called a feat.

/** A scenario or a hero by name. Fan-made ones are written with the word after the name, which is their only mark (docs/design-system.md, Fan-made content). */
export type ShareName = { name: string; fanMade: boolean };
export type ShareSeat = { heroes: ShareName[] };
export type ShareGame = {
  scenario: ShareName;
  seats: ShareSeat[];
  /** The mode in words ("True solo", "Two-handed"). */
  mode: string;
  /** The difficulty in words ("Normal"); null for a game that did not keep its setup, which the card then leaves out. */
  difficulty: string | null;
  /** The resources each hero started with, only when the game used a house rule number (docs/brief.md, Core round); absent for a game as printed. */
  startingResources?: number | undefined;
  /** Set when the game was dealt from a progression (docs/brief.md, Feats); absent for every other game and on a Progression feat, whose condition says it. */
  progression?: true | undefined;
  rounds: number | null;
};

/** A calendar day: the year, the month from 1 to 12 and the day of the month. */
export type ShareDay = { year: number; month: number; day: number };

export type ShareFields = {
  kind: "feat" | "printed";
  /** A feat: the tier or family word as the sheet says it ("Silver", "Slayer"). A printed achievement: its list's name. */
  label: string;
  /** A printed achievement's campaign, when it has one. */
  campaign: string | null;
  /** The key of the badge picture (the feat's id, or the list's seal); the drawer maps it to a picture. */
  badge: string;
  name: string;
  /** A feat's description, or the printed line as printed. */
  condition: string;
  /** The day it was earned, as the player's calendar reads it (the caller reads it in the device's zone, as the feat's sheet does); the card prints it as the date. */
  earnedOn: ShareDay;
  /** The game that earned it; null for a printed achievement and for a feat many games earned. */
  game: ShareGame | null;
};

/** Every fixed word of the card and the text, in one place. */
export const SHARE_WORDS = {
  featEyebrow: "FEAT · EARNED",
  achievementEyebrow: "ACHIEVEMENT",
  separator: " · ",
  seatSeparator: " / ",
  fanMade: " (fan-made)",
  scenarioLabel: "SCENARIO",
  heroesLabel: "HEROES",
  gameLabel: "GAME",
  /** The two modes by name: one seat is true solo, two are two-handed (src/screens/data/seats.ts takes its words from here). */
  trueSolo: "True solo",
  twoHanded: "Two-handed",
  brand: "Middle-Earth Player · ringsplayer.app",
  /** The mark of a game that did not use the printed starting resources. */
  houseRule: "House rule",
  /** The mark of a game dealt from a progression. */
  progression: "Progression",
} as const;

/** "1 resource each", "3 resources each". */
export const resourcesEach = (count: number): string => `${count} ${count === 1 ? "resource" : "resources"} each`;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "10 December 2026". The day is the caller's: no zone or locale is read here, so the same day prints the same words on every device and in the Worker. */
export function dateLine(on: ShareDay): string {
  return `${on.day} ${MONTHS[on.month - 1] ?? ""} ${on.year}`;
}

/** The mode in words for a game of `seatCount` seats. */
export const modeWord = (seatCount: number): string => (seatCount === 1 ? SHARE_WORDS.trueSolo : SHARE_WORDS.twoHanded);

/** A name and its mark apart (the mark is empty for a name that is not fan-made), so a layout that has to cut the name cuts it before the mark. */
export function markParts(n: ShareName): [string, string] {
  return [n.name, n.fanMade ? SHARE_WORDS.fanMade : ""];
}

/** A name with the fan-made word after it when it is fan-made. */
export function markedName(n: ShareName): string {
  return n.fanMade ? n.name + SHARE_WORDS.fanMade : n.name;
}

/** The card's top line, in capitals: "SILVER FEAT · EARNED", or "ACHIEVEMENT · <LIST>" with the campaign after it. */
export function eyebrowOf(f: ShareFields): string {
  if (f.kind === "feat") return `${f.label.toUpperCase()} ${SHARE_WORDS.featEyebrow}`;
  const parts = [SHARE_WORDS.achievementEyebrow, f.label.toUpperCase()];
  if (f.campaign) parts.push(f.campaign.toUpperCase());
  return parts.join(SHARE_WORDS.separator);
}

/** "True solo · Normal · 9 rounds"; the difficulty and the rounds are left out when null. A house rule number says so: "True solo · Easy, 3 resources each · House rule · 9 rounds", and so does a game dealt from a progression: "True solo · Normal · Progression · 9 rounds". */
export function modeLine(g: ShareGame): string {
  const parts = [g.mode];
  if (g.difficulty !== null) {
    const house = g.startingResources;
    parts.push(house === undefined ? g.difficulty : `${g.difficulty}, ${resourcesEach(house)}`);
    if (house !== undefined) parts.push(SHARE_WORDS.houseRule);
  }
  if (g.progression) parts.push(SHARE_WORDS.progression);
  if (g.rounds !== null) parts.push(`${g.rounds} ${g.rounds === 1 ? "round" : "rounds"}`);
  return parts.join(SHARE_WORDS.separator);
}

/** The game on one line: "<scenario> · <mode> · <difficulty> · <n> rounds". */
export function gameLine(g: ShareGame): string {
  return markedName(g.scenario) + SHARE_WORDS.separator + modeLine(g);
}

/** One line per seat: "Aragorn · Legolas · Gimli". */
export function seatLines(g: ShareGame): string[] {
  return g.seats.map((s) => s.heroes.map(markedName).join(SHARE_WORDS.separator));
}
