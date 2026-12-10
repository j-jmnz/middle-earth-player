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
  rounds: number | null;
};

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
  earnedAt: number;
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
  brand: "Middle-Earth Player · ringsplayer.app",
} as const;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "10 December 2026". Read in UTC, not the device's zone or locale, so the same feat prints the same date on every device and in the Worker. */
export function dateLine(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()] ?? ""} ${d.getUTCFullYear()}`;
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

/** "True solo · Normal · 9 rounds"; the difficulty and the rounds are left out when null. */
export function modeLine(g: ShareGame): string {
  const parts = [g.mode];
  if (g.difficulty !== null) parts.push(g.difficulty);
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
