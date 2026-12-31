// The stat templates: ModifyStat (who holds the stat, what a flag means, how long it lasts) and Restrict (a prohibition read from the record's own fields), with the glosses they share. Beside the other verb modules (verbs.ts).
import { cardRef, renderAmount } from "./amounts.ts";
import { ALEP_STANDALONE_STAT_NOTES } from "./alep-standalone.ts";
import { FELL_STAT_NOTES } from "./fellsummer/index.ts";
import { ERECH_STAT_NOTES } from "./families/erech.ts";
import { RIDDLES_STAT_NOTES } from "./families/riddles.ts";
import { ESCAPE_STAT_NOTES } from "./families/escape.ts";
import { BURGLE_STAT_NOTES } from "./families/burgle.ts";
import { FOG_STAT_NOTES } from "./families/fog.ts";
import { POISON_STAT_NOTES } from "./families/poison.ts";
import { ISEN_STAT_NOTES } from "./isen.ts";
import { FLAG_NOTES } from "./stat-notes.ts";
import { RUINS_STAT_NOTES } from "./families/ruins.ts";
import { INVESTIGATION_STAT_NOTES } from "./families/investigation.ts";
import { guardianRestrict } from "./families/guardian.ts";
import { PELARGIR_STAT_NOTES } from "./families/pelargir.ts";
import { isObj, str, type Ctx, type Obj } from "./kit.ts";
import { longDarkRestrict } from "./families/long-dark.ts";
import { renderPick } from "./picks.ts";
import { SMAUG_STAT_NOTES } from "./families/smaug.ts";

type Made = { text: string; read: readonly string[] };
type Template = (ins: Obj, ctx: Ctx) => Made | null;

const amount = (value: unknown, ctx: Ctx): string => renderAmount(value, ctx, renderPick);
const pick = (value: unknown, ctx: Ctx): string => renderPick(value, ctx);

export const STAT_UNTIL: Readonly<Record<string, string>> = {
  endOfPhase: "until the end of the phase",
  endOfRound: "until the end of the round",
  endOfCombat: "until the combat phase ends, that is until the refresh phase begins",
  endOfQuestPhase: "until the end of the quest phase (revealed in another phase: the next quest phase)",
  endOfAttack: "until the end of the attack",
  whileSourceInPlay: "while this card is in play",
  whileSourceActive: "while this card is active",
  whileSourceInVictory: "while this card is in the victory display",
  endOfGame: "until the end of the game",
};

export const untilWords = (until: unknown): string => STAT_UNTIL[str(until)] ?? str(until);

const TARGET_STAT: Readonly<Record<string, string>> = {
  stagingCards: "every enemy and location in the staging area, now and arriving there later while the effect lasts",
  stagingLocations: "every location in the staging area, now and arriving there later while the effect lasts",
  damagedStagingLocations: "every damaged location in the staging area, now and when damaged later while the effect lasts (a healed one, or one that leaves the staging area, loses it)",
  playerAttachments: "every attachment a player controls (an encounter attachment is not held), wherever it is attached, now and entering play later while the effect lasts",
  locationsInPlay: "every location in play (staging area or active) with the trait, now and arriving later while the effect lasts",
  heroes: "every hero in play",
  enemies: "every enemy in play, staged or engaged, now and entering later while the effect lasts",
  allies: "every ally in play, now and entering later",
  characters: "every character in play, now and entering later",
  attacker: "the attacking enemy",
  table: "the table",
  currentQuest: "the main quest card (also while a side quest is the current quest)",
  eachSeat: "each player",
  everyHero: "every hero in play, now and entering play later while the effect lasts",
  questingCharacters: "every character committed to the quest, now and committing later while the effect lasts",
};
// A constant record reads the player who controls the card (the first player when none does; constants.ts); any other record reads the acting player (attack-verbs.ts).
const targetStat = (value: string, ctx: Ctx): string => (value === "actorSeat" ? (ctx.timing === "constant" ? "the player who controls this card (the first player when none does)" : "the acting player") : (TARGET_STAT[value] ?? cardRef(value)));
// What a stat flag means where the bare name would not say it.
const STAT_NOTE: Readonly<Record<string, string>> = {
  ...ESCAPE_STAT_NOTES,
  ...BURGLE_STAT_NOTES,
  ...SMAUG_STAT_NOTES,
  ...FELL_STAT_NOTES,
  ...ERECH_STAT_NOTES,
  ...ALEP_STANDALONE_STAT_NOTES,
  ...RIDDLES_STAT_NOTES,
  ...FOG_STAT_NOTES,
  ...POISON_STAT_NOTES,
  ...ISEN_STAT_NOTES,
  ...RUINS_STAT_NOTES,
  ...INVESTIGATION_STAT_NOTES,
  ...PELARGIR_STAT_NOTES,
  ...FLAG_NOTES,
  progressPlacementCap: " (each placement of progress on the card is cut to this number, whoever places it; a card in the staging area only, the active location is not cut)",
  treacheryUncancelable: " (the When Revealed and Shadow effects of a treachery card cannot be canceled; canceling the whole card, as a player card says, is not barred)",
  cannotBeDiscardedByPlayer: " (a player card effect cannot discard it from play; an encounter card effect and a rule still can)",
  cannotLeaveStaging: " (nothing moves it out of the staging area: not an engagement, a return, a discard or an effect)",
  cannotBeEngaged: " (no player engages it: not optionally, not by an engagement check, not by an effect)",
  blankText: " (its text box is blank: its own effects do not apply, and its printed keywords do not unless keepsKeywords is also held, keywords it gains from another source, an attachment included, stay; its Traits stay)",
  engagedThreatSeat: " (each enemy engaged with that player adds its Threat to the staging area's total, counted live: an enemy that engages later counts too)",
  shufflesIntoTop: " (when its controller shuffles a set-aside card with the encounter keyword into the encounter deck, they may choose to shuffle it into the top cards instead, as many as the amount; the card shuffled in is one of the cards shuffled)",
  progressToSnowbank: " (progress that would be placed on a quest card or the active location goes on a copy of Snowbank instead (a staged copy, or the active one): the first player chooses the copy at the quest, one placement goes whole on one copy, and what exceeds its quest points is lost)",
  damageToSnowbank: " (damage that would be dealt to it is dealt as progress to a copy of Snowbank in the staging area first: the player who deals it chooses the copy, one point at a time, and what exceeds its quest points is lost)",
  cannotHaveTreachery: " (no treachery card can be attached to it)",
  skipDraw: " (no player draws in the draw cards step of the resource phase, extra draws included; a card effect that draws still works)",
  alliesCannotAttack: " (allies cannot be declared as attackers against it)",
  cannotBeCurrentQuest: " (in the quest phase it cannot be the current quest: only a side quest the first player chooses is, else there is none)",
  advanceNow: " (once nothing is resolving the quest advances to the next stage at once)",
  gainsDoomed: " (the Doomed X it gains as it is revealed, each player raising their threat by it)",
  gainsSurge: " (it has the Surge keyword as it is revealed)",
  progressSponge: " (while it is in the staging area it takes the first 2 progress each round that would be placed on a quest card; each copy takes 2)",
  returnsUndeadOnRunOut: " (whenever the encounter deck runs out in the quest phase the topmost Undead enemy in the encounter discard pile returns to the staging area before the reset)",
  keepShadowCards: " (unresolved shadow cards are not discarded at the end of the combat phase, so those dealt to enemies that did not attack stay and add up; an enemy that attacks from the staging area keeps the shadow cards it holds and is dealt one more)",
  cannotBePlacedUnder: " (it cannot be placed facedown under The Black Gate; an effect that places it there leaves it where it is)",
  blankShadowGains: " (a shadow card with no shadow effect of its own gains \"Shadow: Raise defending player's threat by\" this amount when it is flipped)",
  leavesStagingWhenDefeated: " (it cannot leave the staging area, except that damage that destroys it discards it)",
  resolvesHeldShadows: " (the shadow cards it holds as its first attack of the combat phase begins are not discarded first: they resolve with that attack and the card dealt for it)",
  questProgressReduced: " (the progress placed on the current quest is reduced by this amount, after the active location took its share; several holders add)",
  engagedWithAll: " (it stays in the staging area but is considered engaged with each player: it attacks each of them in turn in the combat phase, dealt a shadow card for each attack, and none engages it)",
  attackableByAny: " (any character may be declared as an attacker against it)",
  losesKeywords: " (it loses its Indestructible keyword)",
  engagedThreat: " (while engaged it still adds its Threat to the total Threat in the staging area)",
  passesSorcery: " (when the quest advances each Sorcery card attached to this stage is attached to the next stage instead of being discarded)",
  discardsHost: " (when it leaves play with its host still in play, the host is discarded too; not when it is removed from the game)",
  mustCommit: " (in the quest phase its controller cannot pass the commitment while it is able to commit and has not)",
};

// The flags whose amount is a number the sentence needs inside it.
const AMOUNT_NOTE: Readonly<Record<string, (amount: string) => string>> = {
  needsAttackers: (n) => ` (it cannot take combat damage while attacked by fewer than ${n} characters)`,
  engagedByCost: (n) => ` (in the staging area it is considered engaged with each player with a threat of ${n} or higher, read live; engagement cost modifiers change that number)`,
};

// `cannotLeavePlay` by its holder: a location is never destroyed, and only a Captain (a stage's constant that names it) is put back by the settle sweep (families/pelargir/vale/cannot-leave.ts).
function leaveNote(i: Obj, ctx: Ctx): string {
  const onSelf = i.holders === undefined && (i.target === undefined || i.target === "self");
  const unless = ctx.cardType === "location" && onSelf ? "" : " unless destroyed";
  const captain = ctx.cardType === "quest" && isObj(i.holders) && Array.isArray(i.holders.names) ? "; this Captain is also put back in the staging area by a settle sweep if an effect with no pick moved it out of play while the stage is current" : "";
  return ` (it cannot leave play${unless}: a pick that feeds a discard, a shuffle, a return to a hand or deck, the victory display or a removal from the game does not offer it, and the staging area shuffled into the encounter deck leaves it where it is${captain})`;
}

// Which cards the host refuses (restrictions.ts, attachBlocked): every one, but for those the exception names.
function attachBar(i: Obj): string {
  const boon = i.exceptBoon === true ? "a boon (a card the campaign pool holds as one)" : null;
  if (i.exceptTrait === "objective player card") return `no player card that is not an objective can be attached to this card (an encounter card, an objective and a Condition an encounter card makes can${boon ? `, and so can ${boon}` : ""})`;
  const except = [typeof i.exceptTrait === "string" ? `a card with the trait ${i.exceptTrait}` : null, boon].filter((one) => one !== null);
  return `no card can be attached to this card${except.length > 0 ? ` except ${except.join(" or ")}` : ""}`;
}

export const STAT_TEMPLATES: Readonly<Record<string, Template>> = {
  ModifyStat: (i, ctx) => {
    const lasting = i.until === "endOfPhase" || i.until === "endOfRound" || i.until === "endOfAttack";
    const holders = isObj(i.holders) ? `each ${pick(i.holders, ctx)}${lasting ? " (only the cards that match now: one that arrives later does not get it)" : ""}` : typeof i.target === "string" ? targetStat(i.target, ctx) : "this card";
    const per = typeof i.per === "string" ? ` for each ${i.per}` : "";
    const trait = typeof i.trait === "string" ? (i.target === "stagingCards" ? ` (${i.trait} only: an enemy or a location that holds the Trait)` : ` (${i.trait} only)`) : "";
    const sign = i.subtract === true ? "minus " : "";
    const resources = `${i.eachResource === true ? " for each resource on the holder" : ""}${isObj(i.eachAttached) ? ` for each ${pick(i.eachAttached, ctx)} attached to the holder${i.eachAttached.facedownUnder === true ? " (here: each facedown player card under the holder)" : ""}` : ""}`;
    const stacking = i.doesNotStack === true ? " (does not stack: only the oldest copy of this card in play whose condition holds gives it)" : "";
    // A blank that also reaches a card as it would enter play (families/attachments/entering.ts).
    const entering = i.entering === true ? " (also while a card enters play: an attachment this blanks has lost its Attach to line, so nothing takes it)" : "";
    // The Long Arm of Mordor's stage rule, said as the card prints it: the table flag's gloss alone reads as a stat.
    if (i.stat === "undefendedToStaged") return { text: `the damage of undefended attacks must be dealt to a hero in the staging area if able: the attacked player names which hero takes it, and with none able it goes to the player's own heroes, ${untilWords(i.until)}`, read: ["stat", "amount", "until", "target"] };
    // A step's amount that reads a stat or a count is read once, when the step resolves (modifyStat, attack-verbs.ts); a constant is read again each time the stat is read. The quest points of a circuit stage are read again (mordor/circuit.ts racePoints), so they carry no such sentence.
    const once = isObj(i.amount) && ctx.timing !== "constant" && i.stat !== "questPoints" ? " (read once, when this step resolves: it does not follow the stat afterwards)" : "";
    const inSentence = AMOUNT_NOTE[str(i.stat)];
    const note = i.stat === "cannotLeavePlay" ? leaveNote(i, ctx) : (STAT_NOTE[str(i.stat)] ?? "");
    const said = inSentence ? inSentence(amount(i.amount, ctx)) : `${note} ${sign}${amount(i.amount, ctx)}`;
    return { text: `${holders}${trait}: stat ${str(i.stat)}${said}${once}${per}${resources}, ${untilWords(i.until)}${stacking}${entering}`, read: ["entering", "stat", "amount", "until", "holders", "target", "per", "trait", "subtract", "eachResource", "doesNotStack", "eachAttached"] };
  },
  // A restriction read from the record's own fields; one the template does not word (attach, heroLimit, travelOnly) prints as JSON.
  Restrict: (i, ctx) => {
    // The restriction binds the main quest stage: "this stage" only on a quest card, the stage itself; an encounter side quest is a stage that is defeated too, and its bar holds that side quest only.
    const barred = ctx.cardType === "quest" ? "this stage" : ctx.cardType === "encounter-side-quest" ? (i.thisStage === true ? "this side quest stage (the main quest stage is not held back)" : "this side quest stage and the main quest stage") : "the main quest stage";
    // faq.progress-without-advancing says the progress stays on the stage; that it is defeated at once when the bar ends is the quest-advancement rule (rr.quest-advancement).
    if (i.what === "advance") return { text: `the players cannot defeat ${barred} while this holds (progress that meets or passes its quest points stays on it, faq.progress-without-advancing, and it is defeated at once when this stops holding, rr.quest-advancement)`, read: ["what", "thisStage"] };
    if (i.what === "defend") {
      if (i.anyDefender === true) return { text: "no character can be declared as a defender against this card's attacks (only this card's, not another enemy's)", read: ["what", "anyDefender"] };
      const who = i.allies === true ? "allies" : i.belowSourceHitPoints === true ? "allies with fewer printed hit points than this card" : typeof i.maxWillpower === "number" ? `characters with Willpower ${i.maxWillpower} or less` : "characters";
      return { text: `${who}${typeof i.exceptTrait === "string" ? ` (except those with the trait ${i.exceptTrait})` : ""} cannot be declared as defenders against this card's attacks (only this card's, not another enemy's)`, read: ["what", "allies", "maxWillpower", "belowSourceHitPoints", "exceptTrait"] };
    }
    if (i.what === "attach") return { text: attachBar(i), read: ["what", "exceptTrait", "exceptBoon"] };
    if (i.what === "heroLimit") return { text: "the hero this card is, or is attached to, does not count against the hero limit", read: ["what"] };
    if (i.what === "travelOnly") return { text: "while no location is the active location and the players can travel to this location, they must travel to it: the travel step offers no way to decline it or to go elsewhere", read: ["what"] };
    const guarded = guardianRestrict(i);
    if (guarded) return guarded;
    if (i.what === "commit") return { text: `a player who does not control a ${pick(i.unlessControls, ctx)} cannot commit characters to the quest`, read: ["what", "unlessControls"] };
    const engaged = longDarkRestrict(i);
    if (engaged) return engaged;
    if (i.what === "draw") return { text: `a player who does not control a ${pick(i.unlessControls, ctx)} cannot draw cards through card effects (the framework's draws are not card effects)`, read: ["what", "unlessControls"] };
    if (i.what === "travel" && i.anyLocation === true) return { text: "the players cannot travel to any location while this holds (the active location already in play stays)", read: ["what", "anyLocation"] };
    if (i.what === "makeActive" && typeof i.location === "string") return { text: `no effect but a quest card's can make the location with code ${i.location} the active location while this holds`, read: ["what", "location"] };
    if (i.what === "makeActive") return { text: "player card effects cannot make a location the active location while this holds (an encounter card effect still can)", read: ["what"] };
    if (i.what === "travel" && i.withResources === true) return { text: "the players cannot travel to a location that holds resource tokens while this holds", read: ["what", "withResources"] };
    if (i.what === "travel" && i.safeOnly === true) return { text: "the players cannot travel to a location with the Safe keyword while this holds", read: ["what", "safeOnly"] };
    if (i.what === "travel" && typeof i.exceptTitle === "string") return { text: `the players cannot travel to a location whose title is not ${i.exceptTitle} while this holds (the Trait is no title; another copy of the title may be traveled to)`, read: ["what", "exceptTitle"] };
    if (i.what === "travel" && i.exceptSelf === true) return { text: "the players cannot travel to any location but this one while this card is in play (a Travel Action is not traveling)", read: ["what", "exceptSelf"] };
    if (i.what === "travel") return { text: `the players cannot travel to ${typeof i.location === "string" ? `the location with code ${i.location}${typeof i.guarding === "string" ? ` that guards ${i.guarding}` : ""}` : typeof i.trait === "string" ? `locations with the trait ${i.trait}` : "this location"} while this holds`, read: ["what", "location", "guarding", "trait"] };
    return null;
  },
};
