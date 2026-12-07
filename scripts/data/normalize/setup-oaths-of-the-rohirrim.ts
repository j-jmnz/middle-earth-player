import { countOf, namedBy, setsOf, stepWith } from "./setup-names.ts";
import type { NameIndex, SetupClause } from "./setup-text.ts";

// Rules: alep.setup-ambush-at-erelas, alep.setup-the-battle-for-the-beacon, alep.setup-the-horse-lords-ire (data/rules/entries.json).
// The sentences of the three stage 1A cards of A Long-extended Party's Children of Eorl that the other readers do not read. Each pattern is quoted from a Setup line (data/printed/oaths-of-the-rohirrim.json),
// names the cards it moves, and returns null for a sentence it does not read (or whose card names find no card), so the scenario stays unbuilt and a name is never dropped silently.
export function readOathsOfTheRohirrim(sentence: string, names: NameIndex, after: readonly string[] = []): SetupClause[] | null {
  const named = namedBy(names);
  // A card name the Setup writes in the plural ("Enraged Dunlendings").
  const namedPlural = (phrase: string): string[] => (named(phrase).length > 0 ? named(phrase) : named(phrase.replace(/s$/, "")));
  let match: RegExpExecArray | null;

  // Ambush at Erelas: "Each player searches the encounter deck for a different enemy and adds it to the staging area."
  if (/^Each player searches the encounter deck for (?:1|an?|one) different enemy and adds it to the staging area$/i.test(sentence)) return [stepWith([])("eachPlayerAddsEnemy")];
  // The Battle for the Beacon: "Add Erelas Beacon and 1 Per Player Enraged Dunlendings to the staging area."
  if ((match = /^Add (.+?) and (\d+|an?|one) ?per player (.+?) to the staging area$/i.exec(sentence))) {
    const [fixed, each] = [named(match[1]), namedPlural(match[3] ?? "")];
    return fixed.length === 0 || each.length === 0 ? null : [{ kind: "stage", codes: fixed, perPlayer: null, count: 1 }, { kind: "stage", codes: each, perPlayer: countOf(match[2]), count: 0 }];
  }
  // The Battle for the Beacon: "Add the double-sided side quest to the staging area, Reclaim the Beacon side faceup."
  if ((match = /^Add the double-sided side quest to the staging area, (.+?) side faceup$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [{ kind: "stage", codes, perPlayer: null, count: 1 }];
  }
  // The Horse Lord's Ire: "Set Thruk, the Mount objectives, and the 8 enemies from the Orc-host encounter set aside, out of play."
  if ((match = /^Set (.+?), the Mount objectives, and the (\d+) enemies from the (.+?) encounter set aside,? out of play$/i.exec(sentence))) {
    // The printed count must be the set's enemies (their quantities). The Mounts are the objectives the sentence names by trait, less the ones a later sentence reveals ("The first player reveals Flinthoof and Brightmane"): those are not set aside.
    const set = (match[3] ?? "").trim();
    const enemies = names.cards.filter((card) => card.type === "enemy" && card.encounterSet === set).reduce((sum, card) => sum + card.quantity, 0);
    const revealed = after.flatMap((next) => named(/^The first player reveals (.+?) and adds them to the staging area$/i.exec(next)?.[1]));
    const mounts = names.cards.filter((card) => card.type === "objective" && card.traits.includes("Mount") && !revealed.includes(card.code)).map((card) => card.code);
    const leader = named(match[1]);
    return leader.length === 0 || revealed.length === 0 || enemies !== Number(match[2]) ? null : [{ kind: "aside", codes: [...leader, ...mounts], allCopies: false }, stepWith([])("setSetsAside", { asideSets: setsOf(set) })];
  }
  // The Horse Lord's Ire: "The first player reveals Flinthoof and Brightmane and adds them to the staging area."
  if ((match = /^The first player reveals (.+?) and adds them to the staging area$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [{ kind: "stage", codes, perPlayer: null, count: 1 }];
  }
  // The Horse Lord's Ire: "Then, each other player discards cards from the encounter deck until a location or enemy is discarded and adds it to the staging area."
  if (/^(?:Then, )?each other player discards cards from the encounter deck until a location or enemy is discarded and adds it to the staging area$/i.test(sentence)) {
    return [{ kind: "discardToStaging", types: ["enemy", "location"], amount: "playersLessOne", eachPlayer: true, shuffleFirst: false }];
  }
  return null;
}
