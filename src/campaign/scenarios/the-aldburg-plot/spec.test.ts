// Rules: rr.forced, rr.shadow-effects, rr.damage, rr.surge, rr.first-player, rr.travel, rr.explored, rr.objective-cards, rr.attachment-cards, rr.reveal, rr.ready, rr.quest-advancement, rr.guarded, rr.modifiers, faq.progress-without-advancing (data/rules/entries.json); ledger lines of The Aldburg Plot (data/printed/oaths-of-the-rohirrim.json).
import { announce, answer, attachedTo, attack, cardSpecs, committed, count, damageOn, defend, endPhase, exhausted, handCount, notWon, progressOn, quest, resolve, resourcesOn, reveal, side, stat, threat, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Aldburg Plot (oaths-of-the-rohirrim part 4): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28; seat 1's hero is dh3. `f3` and `f0` attack for 1. `place` is a plain location. A Clue is a double-sided card of 301018 to 301025 showing side B on a hero
// (`clue: true` in `claimed`, `upgraded: true` in the staging area). What a row cannot hold (the false case of a condition, a tie asked of the first player, a limit, a count over three players, a play over rounds) is a test titled with its line id in
// stages.test.ts, clues.test.ts and lines.test.ts.
const NEW_ROUND = { seat: null };
const BEGIN_TRAVEL = { seat: null, phase: "Travel" as const };
const BEGIN_PLANNING = { seat: null, phase: "Planning" as const };
const clue = (code: string, by = "dh1") => ({ code, by, clue: true as const });
const LOOSE = (code: string) => ({ code, upgraded: true as const });

const ROWS: readonly Row[] = [
  // 301012 Red Harvest, 301013 The Prisoner in White, 301014 The Man with the Twisted Lip, 301015 A Fire Rises, 301016 A Case of Identity, 301017 Whisperer in the Darkness: the encounter side quests in the staging area.
  { line: "301012:A:1", name: "Forced: after an enemy engages a player, that player deals 2 damage to a character they control", layout: { staging: ["301012"], engaged: ["f3"] }, act: [announce("engaged", undefined, { subject: "f3" }), answer("dh2")], expect: [damageOn("dh2", 2), damageOn("dh1", 0)] },
  { line: "301012:A:2", name: "Forced: after this stage is defeated the discard pile is shuffled into the deck, each player discards until an enemy and adds it to the staging area, and The Armoury is added", layout: { staging: ["301012"], discard: ["f3"], setAside: ["301024"] }, act: announce("questDefeated", "301012"), expect: [zone("f3", "staging"), zone("301024", "staging")] },
  { line: "301013:A:2", name: "Forced: after this stage is defeated Ossian is added to the staging area", layout: { staging: ["301013"], setAside: ["301021"] }, act: announce("questDefeated", "301013"), expect: zone("301021", "staging") },
  { line: "301014:A:1", name: "Forced: at the end of the round each player raises their threat by 1", layout: { seats: 2, stage: "301036", staging: ["301014"] }, act: announce("endOfRound", undefined, NEW_ROUND), expect: [threat(29, 0), threat(29, 1)] },
  { line: "301014:A:2", name: "Forced: after this stage is defeated The Spy Master is added to the staging area", layout: { staging: ["301014"], setAside: ["301020"] }, act: announce("questDefeated", "301014"), expect: zone("301020", "staging") },
  { line: "301015:A:2", name: "Forced: after this stage is defeated Spreading Inferno is revealed and its Guarded keyword attaches a location from the deck", layout: { staging: ["301015"], setAside: ["301018"], deck: ["place"] }, act: announce("questDefeated", "301015"), expect: [zone("301018", "staging"), attachedTo("place", "301018")] },
  { line: "301016:A:1", name: "Forced: at the end of the staging step cards are discarded until an enemy is discarded and it is revealed", layout: { staging: ["301016"], deck: ["place", "f3", "f0"] }, act: announce("stagingStepEnds", undefined, NEW_ROUND), expect: [zone("f3", "staging"), count("place", "encounterDiscard", 1)] },
  { line: "301016:A:2", name: "Forced: after this stage is defeated Great Mead Hall is added to the staging area", layout: { staging: ["301016"], setAside: ["301025"] }, act: announce("questDefeated", "301016"), expect: zone("301025", "staging") },
  { line: "301017:A:1", name: "Forced: after a location is explored each player raises their threat by 1", layout: { seats: 2, staging: ["301017", "place"] }, act: announce("locationExplored", undefined, { seat: null, subject: "place" }), expect: [threat(29, 0), threat(29, 1)] },
  { line: "301017:A:2", name: "Forced: after this stage is defeated The Whisperer is added to the staging area", layout: { staging: ["301017"], setAside: ["301019"] }, act: announce("questDefeated", "301017"), expect: zone("301019", "staging") },

  // 301018 Spreading Inferno.
  { line: "301018:A:1", name: "Guarded (location): cards are discarded until a location is discarded and it becomes the guard", layout: { staging: ["301018"], deck: ["f3", "place"] }, act: resolve("301018", "whenRevealed"), expect: [attachedTo("place", "301018"), count("f3", "encounterDiscard", 1)] },
  {
    line: "301018:A:2",
    name: "Forced: at the beginning of the travel phase the attached location is discarded, each player raises their threat by 1 and discards their lowest printed cost ally, then Guarded resolves again",
    layout: { phase: "Travel", staging: ["301018"], play: ["ally"], deck: ["place", "f0", "300031"] },
    act: [resolve("301018", "whenRevealed"), announce("beginningOfPhase", undefined, BEGIN_TRAVEL)],
    expect: [zone("place", "encounterDiscard"), threat(29), zone("ally", "discard"), attachedTo("300031", "301018")],
  },
  { line: "301018:A:3", name: "Forced: after the attached location is explored this card flips over", layout: { staging: ["301018"], attached: [{ code: "place", to: "301018", guard: true }] }, act: announce("leftPlay", "place", { explored: true }), expect: side("301018", "B") },
  { line: "301018:B:1", name: "If unattached, attach to the hero with the fewest Clue objectives attached", layout: { staging: [LOOSE("301018")], claimed: [clue("301019", "dh1")] }, act: announce("beginningOfPhase", undefined, BEGIN_PLANNING), expect: attachedTo("301018", "dh2") },
  { line: "301018:B:2", name: "Forced: after attached hero readies, its controller discards the top 4 cards of their deck", layout: { claimed: [clue("301018")], deckOf: ["ally", "ally", "ally", "ally", "ally"] }, act: announce("readied", "dh1"), expect: count("ally", "discard", 4) },

  // 301019 The Whisperer.
  { line: "301019:A:1", name: "Forced: at the end of the round it returns to the staging area and attacks the first player, and the damage is a threat increase instead (28 plus the refresh phase's 1 plus the Whisperer's 5)", layout: { stage: "301036", phase: "Refresh", engaged: ["301019"], deck: ["f0", "f0", "f0"] }, act: [announce("endOfRound", undefined, NEW_ROUND), endPhase], expect: [zone("301019", "staging"), threat(34), damageOn("dh1", 0), damageOn("dh2", 0)] },
  { line: "301019:B:1", name: "When Revealed: A Case of Identity and Red Harvest are added to the staging area", layout: { setAside: ["301016", "301012"] }, act: resolve("301019", "whenRevealed"), expect: [zone("301016", "staging"), zone("301012", "staging")] },
  { line: "301019:B:2", name: "If unattached, attach to the hero with the fewest Clue objectives attached", layout: { staging: [LOOSE("301019")], claimed: [clue("301018", "dh1")] }, act: announce("beginningOfPhase", undefined, BEGIN_PLANNING), expect: attachedTo("301019", "dh2") },
  { line: "301019:B:3", name: "Forced: after attached hero readies, it takes 1 damage", layout: { claimed: [clue("301019")] }, act: announce("readied", "dh1"), expect: [damageOn("dh1", 1), damageOn("dh2", 0)] },

  // 301020 The Spy Master.
  { line: "301020:B:1", name: "When Revealed: A Fire Rises and The Prisoner in White are added to the staging area", layout: { setAside: ["301015", "301013"] }, act: resolve("301020", "whenRevealed"), expect: [zone("301015", "staging"), zone("301013", "staging")] },
  { line: "301020:B:2", name: "If unattached, attach to the hero with the fewest Clue objectives attached", layout: { staging: [LOOSE("301020")], claimed: [clue("301018", "dh1")] }, act: announce("beginningOfPhase", undefined, BEGIN_PLANNING), expect: attachedTo("301020", "dh2") },
  { line: "301020:B:3", name: "Forced: after attached hero readies, its controller discards a non-Clue attachment from it", layout: { claimed: [clue("301020")], attached: [{ code: "attachment", to: "dh1" }] }, act: announce("readied", "dh1"), expect: [count("attachment", "discard", 1), attachedTo("301020", "dh1")] },

  // 301021 Ossian.
  { line: "301021:A:1", name: "Ossian takes no damage with no Clue objective and at most X damage each round with X of them", layout: { engaged: [{ code: "301021", damage: 0 }], claimed: [clue("301018"), clue("301019")] }, act: [], expect: stat("301021", "damageCap", 2) },
  { line: "301021:B:1", name: "If unattached, attach to the hero with the fewest Clue objectives attached", layout: { staging: [LOOSE("301021")], claimed: [clue("301018", "dh1")] }, act: announce("beginningOfPhase", undefined, BEGIN_PLANNING), expect: attachedTo("301021", "dh2") },
  { line: "301021:B:2", name: "Forced: after attached hero readies, its controller discards a card at random from their hand", layout: { claimed: [clue("301021")], hand: ["event"] }, act: announce("readied", "dh1"), expect: [handCount(0), count("event", "discard", 1)] },

  // 301022 Garrison Barracks, 301023 The Horse's Tail.
  { line: "301022:A:1", name: "X is twice the number of Clue objectives the players control", layout: { staging: ["301022"], claimed: [clue("301018"), clue("301019", "dh2")] }, act: [], expect: stat("301022", "threat", 4) },
  { line: "301022:A:2", name: "Travel: all set-aside Dunland enemies are shuffled into the encounter deck", layout: { staging: ["301022"], setAside: ["301027", "301027"], deck: ["f0"] }, act: resolve("301022", "travel"), expect: [count("301027", "encounterDeck", 2), count("301027", "setAside", 0)] },
  { line: "301022:B:1", name: "When Revealed: The Man with the Twisted Lip is added to the staging area", layout: { setAside: ["301014"] }, act: resolve("301022", "whenRevealed"), expect: zone("301014", "staging") },
  { line: "301022:B:2", name: "If unattached, attach to the hero with the fewest Clue objectives attached", layout: { staging: [LOOSE("301022")], claimed: [clue("301018", "dh1")] }, act: announce("beginningOfPhase", undefined, BEGIN_PLANNING), expect: attachedTo("301022", "dh2") },
  { line: "301022:B:3", name: "Forced: after attached hero readies, all resources are discarded from its pool", layout: { claimed: [clue("301022")], heroResources: 3 }, act: announce("readied", "dh1"), expect: [resourcesOn("dh1", 0), resourcesOn("dh2", 3)] },
  { line: "301023:A:1", name: "X is twice the number of Clue objectives the players control", layout: { staging: ["301023"], claimed: [clue("301018"), clue("301019", "dh2"), clue("301020")] }, act: [], expect: stat("301023", "threat", 6) },
  { line: "301023:A:2", name: "Travel: all set-aside Garrison enemies are shuffled into the encounter deck", layout: { staging: ["301023"], setAside: ["301026", "301026"], deck: ["f0"] }, act: resolve("301023", "travel"), expect: [count("301026", "encounterDeck", 2), count("301026", "setAside", 0)] },
  { line: "301023:B:1", name: "When Revealed: Whisperer in the Darkness is added to the staging area", layout: { setAside: ["301017"] }, act: resolve("301023", "whenRevealed"), expect: zone("301017", "staging") },
  { line: "301023:B:2", name: "If unattached, attach to the hero with the fewest Clue objectives attached", layout: { staging: [LOOSE("301023")], claimed: [clue("301018", "dh1")] }, act: announce("beginningOfPhase", undefined, BEGIN_PLANNING), expect: attachedTo("301023", "dh2") },
  { line: "301023:B:3", name: "Forced: after attached hero readies, its controller exhausts another character they control", layout: { claimed: [clue("301023")] }, act: announce("readied", "dh1"), expect: [exhausted("dh2"), exhausted("dh1", false)] },

  // 301024 The Armoury, 301025 Great Mead Hall.
  { line: "301024:A:2", name: "Travel: each player exhausts the ready character they control with the highest Defense", layout: { staging: ["301024"], play: ["ally"] }, act: [resolve("301024", "travel"), answer("dh1")], expect: [exhausted("dh1"), exhausted("dh2", false), exhausted("ally", false)] },
  { line: "301024:B:1", name: "If unattached, attach to the hero with the fewest Clue objectives attached", layout: { staging: [LOOSE("301024")], claimed: [clue("301018", "dh1")] }, act: announce("beginningOfPhase", undefined, BEGIN_PLANNING), expect: attachedTo("301024", "dh2") },
  { line: "301024:B:2", name: "Forced: after attached hero readies, its controller raises their threat by 1", layout: { claimed: [clue("301024")] }, act: announce("readied", "dh1"), expect: threat(29) },
  { line: "301025:A:2", name: "Travel: the players raise their threat by the number of enemies in the staging area", layout: { seats: 2, staging: ["301025", "f3", "f0"], engaged: ["f0"] }, act: resolve("301025", "travel"), expect: [threat(30, 0), threat(30, 1)] },
  { line: "301025:B:1", name: "If unattached, attach to the hero with the fewest Clue objectives attached", layout: { staging: [LOOSE("301025")], claimed: [clue("301018", "dh1")] }, act: announce("beginningOfPhase", undefined, BEGIN_PLANNING), expect: attachedTo("301025", "dh2") },
  {
    line: "301025:B:2",
    name: "Forced: after attached hero readies, 2 progress are discarded from each location and quest card",
    layout: { stage: "301036", progress: 5, staging: [{ code: "300031", progress: 3 }, { code: "301012", progress: 3 }], active: { code: "301024", progress: 3 }, claimed: [clue("301025")] },
    act: announce("readied", "dh1"),
    expect: [progressOn("300031", 1), progressOn("301024", 1), progressOn("301012", 1), progressOn("301036", 3)],
  },

  // 301026 Town Guard, 301027 Dunlending Agents.
  { line: "301026:A:1", name: "If the players control 2 or more Clue objectives, it gets +2 Threat", layout: { staging: ["301026"], claimed: [clue("301018"), clue("301019", "dh2")] }, act: [], expect: stat("301026", "threat", 5) },
  { line: "301026:A:2", name: "Forced: after it destroys a character you control, 1 resource is discarded from each hero you control with a Clue objective", layout: { engaged: ["301026"], claimed: [clue("301018")], heroResources: 2 }, act: announce("characterDestroyedByAttack", undefined, { subject: "dh2", other: "301026" }), expect: [resourcesOn("dh1", 1), resourcesOn("dh2", 2)] },
  { line: "301027:A:1", name: "If the players control 2 or more Clue objectives, it gets +2 Attack", layout: { staging: ["301027"], claimed: [clue("301018"), clue("301019", "dh2")] }, act: [], expect: stat("301027", "attack", 6) },
  { line: "301027:A:2", name: "Forced: after it destroys a character you control, 1 damage is dealt to each hero you control with a Clue objective", layout: { engaged: ["301027"], claimed: [clue("301018")] }, act: announce("characterDestroyedByAttack", undefined, { subject: "dh2", other: "301027" }), expect: [damageOn("dh1", 1), damageOn("dh2", 0)] },

  // 301028 Aldburg Malcontent, 301029 Misty Street, 301030 Well-lit Hall, 301031 Decrepit Hovel.
  { line: "301028:A:1", name: "When Revealed: with 3 or more Clue objectives it gains surge", layout: { claimed: [clue("301018"), clue("301019"), clue("301020", "dh2")], deck: ["f0", "f3"] }, act: reveal("301028"), expect: zone("f0", "staging") },
  { line: "301028:A:2", name: "Shadow: with 2 or more Clue objectives return the attacking enemy to the staging area after the attack", layout: { engaged: ["f3"], claimed: [clue("301018"), clue("301019", "dh2")] }, act: attack("f3", { shadow: "301028", undefended: true }), expect: zone("f3", "staging") },
  { line: "301029:A:1", name: "When Revealed: the highest printed cost ally of the first player loses its tokens and lies facedown attached to this location", layout: { staging: ["301029"], play: [{ code: "ally", damage: 1 }] }, act: resolve("301029", "whenRevealed"), expect: zone("ally", "under") },
  { line: "301029:A:3", name: "Shadow: the defending player discards a non-Clue attachment they control", layout: { engaged: ["f3"], attached: [{ code: "attachment", to: "dh1" }], claimed: [clue("301018")] }, act: [attack("f3", { shadow: "301029" }), defend("dh1")], expect: [count("attachment", "discard", 1), attachedTo("301018", "dh1")] },
  { line: "301030:A:1", name: "While in the staging area, no more than 3 progress is placed on a quest card as a result of questing successfully", layout: { stage: "301036", staging: ["301030"], modified: [{ code: "dh1", from: "301030", stats: [["willpower", 5]] }] }, act: quest("success"), expect: progressOn("301036", 3) },
  { line: "301030:A:2", name: "Shadow: +1 Attack (an undefended attack gets +1 only)", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: "301030", undefended: true }), expect: damageOn("dh1", 2) },
  { line: "301030:A:2", name: "Shadow: +2 Attack instead if the defending character has a Clue attachment", layout: { engaged: ["f3"], claimed: [clue("301018")] }, act: [attack("f3", { shadow: "301030" }), defend("dh1")], expect: damageOn("dh1", 1) },
  { line: "301031:A:2", name: "Shadow: the defending player discards 1 resource from a hero they control", layout: { engaged: ["f3"], heroResources: 2 }, act: [attack("f3", { shadow: "301031", undefended: true }), answer("dh2")], expect: [resourcesOn("dh2", 1), resourcesOn("dh1", 2)] },

  // 301032 Taken by the Night, 301033 False Lead.
  { line: "301032:A:2", name: "Shadow: +1 Attack", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: "301032", undefended: true }), expect: damageOn("dh1", 2) },
  {
    line: "301033:A:2",
    name: "When Revealed: each player removes a hero with a Clue objective from the quest, then exhausts a ready hero that is not committed",
    layout: { claimed: [clue("301018")], committed: ["dh1", "dh2"] },
    act: resolve("301033", "whenRevealed"),
    expect: [committed("dh1", false), committed("dh2"), exhausted("dh1")],
  },

  // 301035 Evil Under the Moon, 301036 Gathering Clues, 301037 The Uncertain Dawn: the quest cards.
  { line: "301035:A:1", name: "Setup: the first player searches the encounter deck for an enemy and adds it to the staging area, then the deck is shuffled", layout: { side: "A", deck: ["place", "f3", "f0"] }, act: [resolve("301035", "setup"), answer("f3")], expect: [zone("f3", "staging"), zone("f0", "encounterDeck")] },
  { line: "301035:B:2", name: "Forced: at the end of the round each player raises their threat by 1", layout: { seats: 2 }, act: announce("endOfRound", undefined, NEW_ROUND), expect: [threat(29, 0), threat(29, 1)] },
  { line: "301035:B:3", name: "If the players control 1 or more Clue objectives, advance to the next stage", layout: { claimed: [clue("301018")] }, act: [], expect: stat("301035", "advanceNow", 1) },
  { line: "301037:B:1", name: "-5 quest points for each Clue objective the players control", layout: { stage: "301037", claimed: [clue("301018"), clue("301019", "dh2")] }, act: [], expect: stat("301037", "questPoints", 35) },
  { line: "301037:A:1", name: "When Revealed: all Suspicious cards and encounter side quests leave the game, the Clues stay, and the set-aside Dunland and Garrison enemies are added to the staging area", layout: { stage: "301037", side: "A", staging: ["301012", "301022", "301019"], claimed: [clue("301020")], discard: ["301023"], setAside: ["301014", "301026", "301027"] }, act: resolve("301037", "whenRevealed"), expect: [zone("301012", "removed"), zone("301022", "removed"), zone("301019", "removed"), zone("301023", "removed"), zone("301014", "removed"), attachedTo("301020", "dh1"), zone("301026", "staging"), zone("301027", "staging")] },
  { line: "301037:B:2", name: "Forced: at the beginning of the quest phase cards are discarded until an enemy is discarded, and it is revealed and added to the staging area", layout: { stage: "301037", phase: "Quest", deck: ["place", "f3", "f0"] }, act: announce("beginningOfPhase", undefined, { seat: null, phase: "Quest" }), expect: [zone("f3", "staging"), count("place", "encounterDiscard", 1)] },
  { line: "301037:B:3", name: "This stage cannot be defeated except at the end of the round: progress that meets its quest points leaves it in play", layout: { stage: "301037", progress: 45 }, act: announce("beginningOfPhase", undefined, BEGIN_PLANNING), expect: [notWon, stat("301037", "questPoints", 45)] },
];

cardSpecs("the-aldburg-plot", ROWS);
