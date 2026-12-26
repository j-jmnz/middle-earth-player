// Who "the acting player" is in a record's steps, read from the record's own fields and the type of its card (the engine's rules: forcedActor in src/rules/windows/triggers.ts, resolveShadowCard in src/rules/combat/shadow.ts, actionEffect in src/rules/player/actions.ts).
import { regionActorNote } from "./alep-regions.ts";
import { isObj, type Ctx, type Obj } from "./kit.ts";

// The card types a player owns: a Forced effect of one answers to its controller. Any other card's Forced effect answers to the player the event happened to.
const PLAYER_TYPES: ReadonlySet<string> = new Set(["hero", "ally", "attachment", "event", "player-side-quest", "contract", "treasure"]);
// An Action of these cards, in play, belongs to no player: any player may trigger it.
const SHARED_TYPES: ReadonlySet<string> = new Set(["objective", "quest", "location"]);
// Events with no player: an encounter card's Forced effect on one then answers to the first player.
const PHASE_EVENTS: ReadonlySet<string> = new Set(["beginningOfPhase", "endOfPhase", "endOfRound", "stagingStepBegins"]);
const ATTACK_EVENTS: ReadonlySet<string> = new Set(["attacks", "attackResolved"]);

// An objective ally that a player controls is used as any other ally: its Action condition names an ally the actor controls (The Blood of Gondor, 06132:A:2), so it is the controller's alone.
// Keyed to the card itself (the condition names an ally the actor controls with the card's own name), so a quest card or a location whose condition reads another ally keeps the shared reading.
const controllerOnly = (effect: Obj, ctx: Ctx): boolean => ctx.cardName !== undefined && JSON.stringify(effect.condition ?? null).includes(`"type":"ally","control":"you","names":[${JSON.stringify(ctx.cardName)}]`);

const makesFirstPlayerAct = (step: unknown): boolean => {
  const ins = step as Obj | null;
  return ins !== null && typeof ins === "object" && (ins.who === "firstPlayer" || (ins.verb === "ForEachPlayer" && ins.order === "firstFirst" && ins.limit === 1 && ins.seats === undefined));
};

// A line saying who the acting player is, or "" when the record's fields do not decide it.
export function actorNote(effect: Obj, ctx: Ctx): string {
  const timing = effect.timing;
  const trigger = typeof effect.trigger === "string" ? effect.trigger : "";
  const encounterCard = ctx.cardType !== undefined && !PLAYER_TYPES.has(ctx.cardType);
  const onMap = regionActorNote(effect, ctx);
  if (onMap) return onMap;
  // A When Revealed record that itself makes the first player act: `who: firstPlayer` on a step, or a ForEachPlayer with no seats filter (a filter such as engaged or guardian does not start at the first player) that starts with the first player and stops after one.
  if (timing === "whenRevealed" && encounterCard && Array.isArray(effect.instructions) && effect.instructions.some(makesFirstPlayerAct)) return "the acting player is the first player (the record names the first player, not the player who revealed the card)";
  // A Travel effect that engages an enemy: the player who takes the travel opportunity is the first player, so the first player engages it (the engine: the travel window opens for the first living seat, src/rules/engine/machine.ts).
  // Not when a step switches the actor (a player chosen to engage: Chetwood Forest, 09018:A:1).
  const stepVerbs = Array.isArray(effect.instructions) ? effect.instructions.map((step) => (isObj(step) ? step.verb : undefined)) : [];
  if (timing === "travel" && stepVerbs.includes("Engage") && !stepVerbs.includes("SwitchActor")) return "the acting player is the first player, who takes the travel opportunity (with separate staging areas, each player in turn): that player engages the enemy";
  // A Travel effect that has "the acting player's" enemies attack: the first player acts, as above.
  if (timing === "travel" && Array.isArray(effect.instructions) && effect.instructions.some((step) => isObj(step) && step.verb === "ImmediateAttackEach" && step.own === true)) return "the acting player is the first player, who takes the travel opportunity";
  // A Travel cost that damages the first player's exhausted characters: with none the cost has no target and the players cannot travel there (rr.cost, 303089:A:2).
  if (timing === "travel" && stepVerbs.includes("DamageEach") && /"controlledBy":"firstPlayer"/.test(JSON.stringify(effect.instructions ?? null))) return "the acting player is the first player, who takes the travel opportunity; the damage is a cost of the Travel, so the players cannot travel here while the first player controls no exhausted character";
  // The effect an attack leaves for its damage (AfterAttack with onDamage) runs for the attack's seat: the controller of the damaged hero, whoever played the card that left it (303081:A:1).
  if (/"onDamage":true/.test(JSON.stringify(effect.instructions ?? null))) return "the acting player in the steps after the damage is the controller of the damaged hero, the defending player (the player the attack is against), not the player who played this card";
  if (timing === "shadow") return "the acting player is the defending player (the player the attack is against)";
  // A card that leaves play names the seat that controlled it in the event (it has no controller afterwards): the objective-hero's "If it leaves play, you are eliminated" is that player's.
  if ((timing === "forced" || timing === "triggered") && encounterCard && trigger === "leftPlay" && effect.subject === "self" && /"verb":"Eliminate(Player|AfterAttack)"/.test(JSON.stringify(effect.instructions ?? null))) return "the acting player is the player who controlled the card when it left play (the leave-play event names that player, the card having no controller afterwards)";
  if ((timing === "forced" || timing === "triggered") && encounterCard) {
    if (ATTACK_EVENTS.has(trigger)) return "the acting player is the defending player (the player the attack is against)";
    if (trigger === "engaged") return "the acting player is the player the enemy engaged";
    if (PHASE_EVENTS.has(trigger)) return "the acting player is the first player (a phase has no player of its own)";
    // questDefeating resolves for the first player (resolveDefeating); questDefeated is queued for the seat that revealed the side quest (defeatSideQuest queues it with the quest's controller).
    if (trigger === "questDefeating" && ctx.cardType === "encounter-side-quest") return "the acting player is the first player (an encounter side quest is no player's: its defeat names no player)";
    if (trigger === "questDefeated" && ctx.cardType === "encounter-side-quest") return "the acting player is the player who revealed the side quest";
    if (trigger !== "") return "the acting player is the player the event happened to (the first player when the event names no player)";
  }
  // A quest stage belongs to no player: what its Constant reads of "the actor" is the first player (the player whose stage it is while the stages are split).
  // A Response of an encounter card to a phase event: the event names no player, so the first player answers it (the staging step, alep.errata.500022).
  if (timing === "response" && encounterCard && PHASE_EVENTS.has(trigger)) return "the acting player is the first player (a phase has no player of its own)";
  if (timing === "constant" && ctx.cardType === "quest" && /"kind":"(controls|handSize|anyHand)"|"hand":true/.test(JSON.stringify(effect))) return "the acting player is the first player (a quest stage belongs to no player; while the stages are split between the players, the player whose stage it is)";
  if (timing === "action" && ctx.cardType !== undefined && SHARED_TYPES.has(ctx.cardType)) {
    if (controllerOnly(effect, ctx)) return "only the player who controls it may trigger it, as for any ally; the acting player is that player";
    // An objective ally in a player's area is that player's ally (actionEffect: controlledAlly).
    if (ctx.allyLike === true && effect.anyPlayer !== true && effect.limit !== "oncePerRoundEachPlayer") return "while a player controls it, only that player may trigger it, as for any ally; while no player does, any player may; the acting player is the one who does";
    return "any player may trigger it; the acting player is the one who does";
  }
  return "";
}
