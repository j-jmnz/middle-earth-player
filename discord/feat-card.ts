// What the bot makes of a post request (docs/discord-issues.md, Feats): the ids the account server sends become the card's fields and the message's embed. The names, conditions and lists come from
// share-names.generated.ts, which the data build writes from the app's own catalogues; nothing the player typed reaches the card, so a changed app cannot make the bot post other words.
import type { Look } from "../src/campaign/feats/share/layout.ts";
import { dateLine, markedName, modeLine, modeWord, seatLines, SHARE_WORDS, type ShareDay, type ShareFields, type ShareGame, type ShareName } from "../src/campaign/feats/share/fields.ts";
import { FEAT_NAMES, HERO_NAMES, PRINTED_NAMES, SCENARIO_NAMES } from "./share-names.generated.ts";

/** The ids of one share, as the account server sends them. */
export type PostRequest = {
  kind: "feat" | "printed";
  /** The feat's id or the printed achievement's id. */
  id: string;
  earnedOn: ShareDay;
  /** The look of the card the player chose in the share sheet. Missing (an account server from before the choice) means Dark. */
  look?: Look;
  /** The game that earned a feat of one game; null for any other. The heroes are card codes, a list for each seat. */
  game: { scenarioId: string; seats: string[][]; difficulty: string | null; rounds: number | null; startingResources?: number; progression?: true } | null;
};

const named = ([name, fanMade]: readonly [string, boolean]): ShareName => ({ name, fanMade });


function gameOf(game: NonNullable<PostRequest["game"]>): ShareGame | null {
  const scenario = SCENARIO_NAMES[game.scenarioId];
  if (!scenario || game.seats.length < 1) return null;
  const seats = game.seats.map((codes) => codes.map((code) => HERO_NAMES[code]));
  if (seats.some((heroes) => heroes.length < 1 || heroes.some((hero) => hero === undefined))) return null;
  return { scenario: named(scenario), seats: seats.map((heroes) => ({ heroes: heroes.map((hero) => named(hero!)) })), mode: modeWord(game.seats.length), difficulty: game.difficulty, ...(game.progression ? { progression: true as const } : {}), ...(game.startingResources === undefined ? {} : { startingResources: game.startingResources }), rounds: game.rounds };
}

/**
 * The card's fields for a request, or null when an id is not in the lists. A feat of many games and a printed achievement take no game, whatever the request holds (docs/brief.md, Feats); a feat of one game
 * with no game in the request has none either. A game that names an unknown scenario or hero makes the whole request unknown.
 */
export function fieldsOf(request: PostRequest): ShareFields | null {
  if (request.kind === "printed") {
    const printed = PRINTED_NAMES[request.id];
    if (!printed) return null;
    const [name, text, list, campaign, seal] = printed;
    return { kind: "printed", label: list, campaign, badge: seal, name, condition: text, earnedOn: request.earnedOn, game: null };
  }
  const feat = FEAT_NAMES[request.id];
  if (!feat) return null;
  const [name, condition, label, form] = feat;
  const game = form === "game" && request.game ? gameOf(request.game) : null;
  if (form === "game" && request.game && !game) return null;
  return { kind: "feat", label, campaign: null, badge: request.id, name, condition, earnedOn: request.earnedOn, game };
}

/** Discord's own limits for an embed (https://docs.discord.com/developers/resources/message): a field's value holds 1024 characters. */
const VALUE_MAX = 1024;
const cut = (text: string): string => (text.length <= VALUE_MAX ? text : `${text.slice(0, VALUE_MAX - 1)}…`);

export type EmbedField = { name: string; value: string; inline?: boolean };
export type Embed = { title: string; color: number; image: { url: string }; fields: EmbedField[]; footer: { text: string } };

/** The file name of the card in the message; the embed's image points at it. */
export const CARD_FILE = "card.png";
/** The embed's side colour: the Dark card's eyebrow green, for either look. */
export const EMBED_COLOR = 0x8fa894;

/** The embed's fields: the name as its title and, as fields, what it is, the condition, then the scenario, the heroes and the game of a feat of one game. A printed achievement is never called a feat. */
export function embedOf(f: ShareFields): Embed {
  const fields: EmbedField[] = [];
  if (f.kind === "feat") {
    fields.push({ name: "Feat", value: `${f.label} feat`, inline: true });
    fields.push({ name: "Condition", value: cut(f.condition) });
  } else {
    fields.push({ name: "Achievement", value: cut(f.campaign ? `${f.label}${SHARE_WORDS.separator}${f.campaign}` : f.label), inline: true });
    fields.push({ name: "Printed line", value: cut(f.condition) });
  }
  if (f.game) {
    fields.push({ name: "Scenario", value: cut(markedName(f.game.scenario)), inline: true });
    fields.push({ name: "Game", value: cut(modeLine(f.game)), inline: true });
    const seats = seatLines(f.game);
    fields.push({ name: "Heroes", value: cut(seats.length > 1 ? seats.map((line, i) => `Seat ${i + 1}: ${line}`).join("\n") : (seats[0] ?? "")) });
  }
  return { title: f.name, color: EMBED_COLOR, image: { url: `attachment://${CARD_FILE}` }, fields, footer: { text: dateLine(f.earnedOn) } };
}

/** A name as plain text inside bold markdown: no formatting, no mention, one line, at most 80 characters. */
export function plainName(name: string): string {
  const flat = name.replace(/[\r\n\t]+/g, " ").replace(/[\\*_~`|>#[\]()<@]/g, (char) => `\\${char}`).trim();
  return flat.length <= 80 ? flat : `${flat.slice(0, 79)}…`;
}

/** The line above the embed. The player is named in text, and the message turns every mention off, so no one is pinged. */
export function contentOf(f: ShareFields, player: string): string {
  const who = `**${plainName(player) || "A player"}**`;
  return f.kind === "feat" ? `${who} earned the feat **${plainName(f.name)}**` : `${who} completed the achievement **${plainName(f.name)}**`;
}
