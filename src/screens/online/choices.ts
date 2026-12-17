// What the standalone briefing keeps across the sign-in of its Online choice (return.ts, `ReturnChoices`): every choice on the page, so the player comes back to the same briefing. Pure.
import type { Difficulty } from "../../catalog/scenario-data";
import { DIFFICULTIES } from "../../catalog/scenario-data";
import type { ReturnChoices } from "./return";

export type BriefingChoices = {
  online: true;
  difficulty: Difficulty;
  deckId: string | null;
  ringBearer: string | null;
  openHands: boolean;
  spectators: boolean;
  /** A public table, listed for every signed-in player, and whether the bot announces it on Discord. A kept set that holds neither is a private table. */
  isPublic: boolean;
  announce: boolean;
};

/** The choices as the sign-in's keeper holds them. */
export const keptChoices = (choices: BriefingChoices): ReturnChoices => ({ ...choices });

/** The choices a keeper handed back, or null when they are not a briefing's (a keeper holds JSON of any shape). */
export function readChoices(kept: ReturnChoices | null): BriefingChoices | null {
  if (kept === null || kept["online"] !== true) return null;
  const { difficulty, deckId, ringBearer, openHands, spectators } = kept;
  if (typeof difficulty !== "string" || !(DIFFICULTIES as readonly string[]).includes(difficulty)) return null;
  if (deckId !== null && typeof deckId !== "string") return null;
  if (ringBearer !== null && typeof ringBearer !== "string") return null;
  if (typeof openHands !== "boolean" || typeof spectators !== "boolean") return null;
  const isPublic = kept["isPublic"] === true;
  return { online: true, difficulty: difficulty as Difficulty, deckId, ringBearer, openHands, spectators, isPublic, announce: isPublic && kept["announce"] === true };
}
