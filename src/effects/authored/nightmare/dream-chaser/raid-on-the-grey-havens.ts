import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

import { AUTHORED_EFFECTS as BASE_EFFECTS } from "../../raid-on-the-grey-havens.ts";
import { copyLine, withCopies } from "../../reprint.ts";

// The Raid on the Grey Havens Nightmare (deck 9048, data/printed/nightmare.json). The setup card's recipe is the build's; its lines bar attachments on the two Raiders and make each player search for a different unique location (the Dream-chaser is the first player's). Sahír's Advance (904802)
// takes the place of the standard stage 2 and reads the resources on Na'asiyah as Captain Sahír's too. The Raiders read resources (Pillager attacks again, Pyromaniac grows), the Elite Marauder's excess damage goes to an Aflame location in the staging area, the three ships and the Burning Tower damage
// themselves or the players, and Sudden Assault and Infiltration send damage and resources about. New: the flags `resourcesPooled`, `pooledResources` and `excessDamagesAflame`, the verbs `SpreadHeroResources` and `SendAttackDamageToPicked` in the aflame family, and the search selector `unique`
// (rules/interpret/search.ts). The readings are in docs/scenarios/dream-chaser/raid-on-the-grey-havens.md (Nightmare).
// Rules: dcce.aflame, dcce.stormcaller-elite, rr.setup, rr.search, rr.forced, rr.after, rr.travel, rr.effects, rr.modifiers, rr.cannot, rr.damage, rr.first-player, rr.shadow-effects, rr.immune, rr.drawing-cards, rr.reveal, rr.winning-the-game, faq.reveal-and-add, faq.additional-attacks, faq.limitations-on-attacks (data/rules/entries.json).
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const AFLAME: PickSpec = { type: "location", control: "any", aflame: true };
const RAIDER: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Raider" };
const ELITE = ["Captain Sahír", "Na'asiyah"] as const;
const SAHIR = "11076";
const NAASIYAH = "11078";
const DREAM_CHASER_CODE = "11039";
// A defended attack and an Aflame location in play: only the damage of a defended attack goes to the location (904811:A:2, "instead of the defending character").
const DEFENDED_WITH_AFLAME: Condition = { kind: "all", conditions: [{ kind: "undefended", is: false }, { kind: "canPick", pick: AFLAME }] };
const ANY_CHARACTER: PickSpec = { type: "character", control: "any" };

// The records with their copies made. The shipped ledger the copies test reads holds no Nightmare line, so the records the app loads are plain clones; this list keeps the copy bookkeeping for the test of this box (src/rules/families/aflame/nightmare.test.ts), which reads the lines from data/printed.
export const WITH_COPIES: readonly Effect[] = withCopies(
  [
    // 904801 Raid on the Grey Havens Nightmare. A:2: Captain Sahír and Na'asiyah cannot have attachments while in play. A:3 (Setup; its searches replace the quest card's \"add Dream-chaser\" step, so they run before the quest card's Aflame discard: the record is a `duringSetup` Forced effect, whose frames go down on top of the quest card's Setup frames and resolve first, src/rules/families/nightmare/setup.ts): the Dream-chaser, which the scenario's piles stage, goes back into the encounter deck; each player in player order searches the deck for a different unique location and adds it to the
    // staging area, the first player's search taking the Dream-chaser (a lone player takes it: the game is as the standard one). The deck is shuffled when the searches end, and the quest card's Setup then shuffles it again and discards for Aflame.
    { id: "904801:constant:1", cardCode: "904801", lines: ["904801:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, names: [...ELITE] } }] },
    {
      id: "904801:forced:1",
      cardCode: "904801",
      lines: ["904801:A:3"],
      timing: "forced",
      trigger: "duringSetup",
      instructions: [
        { verb: "ReturnStagedToDeck", code: DREAM_CHASER_CODE },
        { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchMove", type: "location", unique: true, to: "staging", different: true, deckOnly: true, require: DREAM_CHASER_CODE }] },
        { verb: "ShuffleEncounterDeck" },
      ],
    },

    // 904802 Sahír's Advance. A:1: as the standard stage 2 (11037:A:1): Na'asiyah and Captain Sahír join the staging area, each player reveals the top card, both get resources equal to the damage on the Dream-chaser, each other Raider gets 1.
    // B:1: the resources on Na'asiyah are on Captain Sahír too (his own are removed first). B:2: a Raider revealed by the encounter deck enters play with 1 resource (as 11037:B:2). B:3: with both in the victory display the players win at once.
    {
      id: "904802:whenRevealed:1",
      cardCode: "904802",
      lines: ["904802:A:1"],
      timing: "whenRevealed",
      instructions: [
        { verb: "StageSetAside", code: NAASIYAH },
        { verb: "StageSetAside", code: SAHIR },
        { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "RevealEncounter" }] },
        { verb: "Each", pick: { type: "enemy", control: "any", staging: true, names: [...ELITE] }, instructions: [{ verb: "PlaceResourceTokens", amount: { stat: "damage", ofNamed: "Dream-chaser" }, on: "picked" }] },
        { verb: "Each", pick: { ...RAIDER, exceptNames: [...ELITE] }, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "picked" }] },
      ],
    },
    {
      id: "904802:constant:1",
      cardCode: "904802",
      lines: ["904802:B:1"],
      timing: "constant",
      instructions: [
        { verb: "ModifyStat", stat: "resourcesPooled", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, names: ["Na'asiyah"] } },
        { verb: "ModifyStat", stat: "pooledResources", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, names: ["Captain Sahír"] } },
      ],
    },
    copyLine("11037:B:2", "904802:B:2"),
    { id: "904802:constant:2", cardCode: "904802", lines: ["904802:B:3"], timing: "constant", condition: { kind: "all", conditions: [{ kind: "inVictory", code: SAHIR, is: true }, { kind: "inVictory", code: NAASIYAH, is: true }] }, instructions: [{ verb: "WinGame" }] },

    // 904803 Corsair Pillager. A:1: in the combat phase, as its attack ends, it makes 1 additional attack for each resource on it (counted then, once a round; each is dealt a new shadow card). A:2: after the players travel to an Aflame location, 1 resource on it for each damage on that location.
    {
      id: "904803:forced:1",
      cardCode: "904803",
      lines: ["904803:A:1"],
      timing: "forced",
      trigger: "attackResolved",
      subject: "self",
      limit: "oncePerRound",
      condition: { kind: "all", conditions: [{ kind: "phase", is: "Combat" }, { kind: "sourceIn", zone: "engaged" }] },
      instructions: [{ verb: "Repeat", times: { stat: "resources", of: "self" }, instructions: [{ verb: "ImmediateAttack" }] }],
    },
    { id: "904803:forced:2", cardCode: "904803", lines: ["904803:A:2"], timing: "forced", trigger: "traveled", subject: AFLAME, instructions: [{ verb: "PlaceResourceTokens", amount: { stat: "damage", of: "subject" }, on: "self" }] },

    // 904804 Corsair Pyromaniac. A:1: +1 Threat, Attack and Defense for each resource on it. A:2: after a card is placed underneath The Havens Burn, 1 resource on it (each copy, each card).
    { id: "904804:constant:1", cardCode: "904804", lines: ["904804:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { stat: "resources", of: "self" }, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "attack", amount: { stat: "resources", of: "self" }, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "defense", amount: { stat: "resources", of: "self" }, until: "whileSourceInPlay", target: "self" }] },
    { id: "904804:forced:1", cardCode: "904804", lines: ["904804:A:2"], timing: "forced", trigger: "placedUnder", subject: { type: "location", control: "any" }, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }] },

    // 904805 Elite Marauder. A:1: for each point of excess combat damage it deals, the defending player places 1 damage on an Aflame location in the staging area of his choice (families/defense/excess.ts).
    { id: "904805:constant:1", cardCode: "904805", lines: ["904805:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "excessDamagesAflame", amount: 1, until: "whileSourceInPlay", target: "self" }] },

    // 904806 Nárelenya, 904807 Dawn Star, 904808 Silver Wing (Aflame and Immune to player card effects are keywords). A:2: after the first player plays an ally from his hand / draws any number of cards / attacks an enemy, 1 damage to the card, while it is in play.
    { id: "904806:forced:1", cardCode: "904806", lines: ["904806:A:2"], timing: "forced", trigger: "played", subject: { type: "ally", control: "you" }, eventSeat: "you", instructions: [{ verb: "DamageCard", amount: 1, target: "self" }] },
    { id: "904807:forced:1", cardCode: "904807", lines: ["904807:A:2"], timing: "forced", trigger: "cardsDrawn", eventSeat: "you", instructions: [{ verb: "DamageCard", amount: 1, target: "self" }] },
    { id: "904808:forced:1", cardCode: "904808", lines: ["904808:A:2"], timing: "forced", trigger: "enemyAttacked", subject: { type: "enemy", control: "any" }, eventSeat: "you", instructions: [{ verb: "DamageCard", amount: 1, target: "self" }] },

    // 904809 Burning Tower (Aflame 5 is a keyword). A:2: in the staging area no damage can be healed, on any card. A:3: after damage is placed on it, the first player chooses X different characters, X the damage now on it, and 1 damage is dealt to each.
    { id: "904809:constant:1", cardCode: "904809", lines: ["904809:A:2"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, until: "whileSourceInPlay", holders: ANY_CHARACTER }, { verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true } }, { verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, until: "whileSourceInPlay", holders: { type: "location", control: "any" } }] },
    {
      id: "904809:forced:1",
      cardCode: "904809",
      lines: ["904809:A:3"],
      timing: "forced",
      trigger: "damaged",
      subject: "self",
      instructions: [{ verb: "Repeat", times: { stat: "damage", of: "self" }, instructions: [{ verb: "Pick", pick: { ...ANY_CHARACTER, different: true, who: "firstPlayer" } }, { verb: "DamageCard", amount: 1, target: "picked" }] }],
    },

    // 904810 Sudden Assault. A:1: each player in player order deals 2 damage to an Aflame location in play or reveals 1 encounter card; the damage is offered only with an Aflame location. A:2 (Shadow): the defending player deals 2 damage to an Aflame location in play, or the attacker makes an additional attack after this one.
    {
      id: "904810:whenRevealed:1",
      cardCode: "904810",
      lines: ["904810:A:1"],
      timing: "whenRevealed",
      instructions: [
        {
          verb: "ForEachPlayer",
          order: "firstFirst",
          instructions: [
            {
              verb: "Choose",
              who: "actor",
              options: [
                { id: "damage", requires: { kind: "canPick", pick: AFLAME }, instructions: [{ verb: "Pick", pick: AFLAME }, { verb: "DamageCard", amount: 2, target: "picked" }] },
                { id: "reveal", instructions: [{ verb: "RevealEncounter" }] },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "904810:shadow:1",
      cardCode: "904810",
      lines: ["904810:A:2"],
      timing: "shadow",
      instructions: [
        {
          verb: "Choose",
          who: "actor",
          options: [
            { id: "damage", requires: { kind: "canPick", pick: AFLAME }, instructions: [{ verb: "Pick", pick: AFLAME }, { verb: "DamageCard", amount: 2, target: "picked" }] },
            { id: "attack", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ImmediateAttack" }] }] },
          ],
        },
      ],
    },

    // 904811 Infiltration. A:1: 1 resource from each hero in play is spread evenly over the Raiders in play or set aside. A:2 (Shadow): the damage of a defended attack goes on an Aflame location in play the defending player picks (the character takes it as usual with none or when undefended).
    { id: "904811:whenRevealed:1", cardCode: "904811", lines: ["904811:A:1"], timing: "whenRevealed", instructions: [{ verb: "SpreadHeroResources" }] },
    { id: "904811:shadow:1", cardCode: "904811", lines: ["904811:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: AFLAME, when: DEFENDED_WITH_AFLAME }, { verb: "SendAttackDamageToPicked", when: DEFENDED_WITH_AFLAME }] },
  ],
  { pool: BASE_EFFECTS },
);

export const AUTHORED_EFFECTS: readonly Effect[] = WITH_COPIES.map((record) => ({ ...record }));

export const AUTHORED_REPLACES: readonly string[] = [];
