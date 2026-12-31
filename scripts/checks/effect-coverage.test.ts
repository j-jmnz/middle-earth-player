import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { NIGHTMARE_PLAYABLE, PLAYABLE_SCENARIOS as PLAYABLE } from "../../src/campaign/playable.ts";
import { AUTHORED_EFFECTS, AUTHORED_REPLACES, EFFECTS, GENERATED_EFFECTS } from "../../src/effects/index.ts";
import { textCheck, unappliedLines } from "../../src/catalog/active-text.ts";
import { shippedLedger } from "../../src/catalog/printed-ledger.ts";

import { loadCards } from "../data/load-cards.ts";
import { generateEffects } from "../data/effects/generate.ts";
import { lineTimings } from "../data/normalize/timings.ts";
import { isKeywordLine } from "../data/normalize/keywords.ts";
import { keyOf, lineId, loadLedger, printedLine } from "../data/printed/ledger.ts";
import { isPoolCard, withPool } from "../data/printed/pool.ts";
import { PLAYER_REQUESTS } from "../data/printed/scope.ts";
import { authoredFileNames, authoredOrder, renderAuthoredBarrel } from "../data/effects/barrel.ts";
import { ROOT } from "../data/paths.ts";
import { openLines } from "../data/effects/open-lines.ts";
import { OPEN_LINES } from "../../src/effects/open-lines.ts";
import { dealtCodes, loadCampaign, loadCampaigns, loadCampaignsInOrder, loadLedgeredScenarios, nightmareCodes, starterCodes } from "../data/load-scenarios.ts";

// Every printed line of a card the Fellowship scenarios deal is owned: by an effect record that names it in
// `lines`, by a keyword the engine reads (a line that is only keywords), or by an `inert` entry in the printed-text
// ledger (data/printed). Every record names lines that exist and belong to its own card. A line no template reads
// is listed by `pnpm effects draft` for an agent to author.
const cards = loadCards();
const scenarios = loadLedgeredScenarios();
const campaign = loadCampaign();
const ledger = loadLedger();
// The box ledger plus the pool's lines (every deck-legal player card outside the box, from its source text).
const lines = withPool(ledger, cards);
const byCode = new Map(cards.map((card) => [card.code, card]));

// A scenario is playable when every printed line of the cards it deals is owned, its campaignPlaced cards (the boons
// 141044's Resolution attaches) included. Scenarios 1 to 3 are. Scenarios 4 to 6 are built (data/scenarios, with their
// campaign cards) and not yet playable: phases 14 to 16 write their records. The campaign cards' Setup and Resolution
// lines are owned for all six, which is the 8d exit. The list is src/campaign/playable.ts, which also gates standalone play.
const campaignCards = new Set(Object.values(campaign.campaignCards));
// The player's requests (scripts/data/printed/scope.ts: The Shirefolk and the four core-set Learn to Play decks) are held to the
// same rule as the starter cards: every printed line owned.
// A scenario's Nightmare deck is held to the rule only once it is in NIGHTMARE_PLAYABLE (docs/scenarios/nightmare.md, Nightmare).
const dealt = new Set([
  ...dealtCodes(campaign, scenarios.filter((scenario) => PLAYABLE.includes(scenario.id)), { nightmare: false }),
  ...nightmareCodes(scenarios.filter((scenario) => NIGHTMARE_PLAYABLE.includes(scenario.id))),
  ...campaignCards,
  ...starterCodes(campaign),
  ...PLAYER_REQUESTS,
]);
const unplayable = scenarios.filter((scenario) => !PLAYABLE.includes(scenario.id));
const nightmareUnplayable = scenarios.filter((scenario) => scenario.nightmare && !NIGHTMARE_PLAYABLE.includes(scenario.id));

// The printed lines of these cards that no record, keyword or inert mark owns.
function openOf(codes: Iterable<string>): string[] {
  return [...codes].flatMap((code) =>
    ledger.entries
      .filter((entry) => entry.code === code)
      .flatMap((entry) => entry.lines.map((line, at) => ({ id: lineId(code, entry.side, at + 1), line, entry })))
      .filter(({ id, line, entry }) => !EFFECTS.some((effect) => effect.lines.includes(id)) && !isKeywordLine(line) && !entry.inert.some((mark) => id.endsWith(`:${mark.line}`)))
      .map(({ id }) => id),
  );
}

// The Campaign Setup of a Dream-chaser campaign card whose box prints no Setup line (The Thing in the Depths, 11194): the cards to set aside are the scenario's Campaign Setup rule (dcce.campaign-setup-*), and the
// record cites the card's "You are playing Campaign Mode." marker line, which has no other game effect.
// The Black Gate Opens' campaign card (146074) holds the flag endsInDefeat for the whole scenario by a constant record that cites its Resolution line: the scenario has no win, and its last player's elimination runs that Resolution (user decision, 2026-11-12).
// Fog on the Barrow-downs' stage 4B prints only Forced lines, so the flag holdsWin (its defeat does not win the game, the Forced line sends the player back to stage 3B) is a constant record citing the Forced line that says what the defeat does.
const isCampaignMarker = (effect: { cardCode: string; timing: string }, line: string): boolean =>
  (effect.cardCode === "11194" && effect.timing === "campaignSetup" && line === "You are playing Campaign Mode.") ||
  (effect.cardCode === "146074" && effect.timing === "constant" && line.startsWith("Resolution:")) ||
  (effect.cardCode === "148004" && effect.timing === "constant" && line.startsWith("Forced: After this stage is defeated"));

describe("effect coverage", () => {
  for (const code of [...dealt].sort()) {
    const card = byCode.get(code);
    it(`${code} ${card?.name ?? "(not in data/cards)"} owns every printed line`, () => {
      expect(card, `${code} is in data/cards`).toBeDefined();
      const entries = ledger.entries.filter((entry) => entry.code === code);
      expect(entries.length, `${code} has a printed-text ledger entry`).toBeGreaterThan(0);
      for (const entry of entries) {
        entry.lines.forEach((line, at) => {
          const id = lineId(code, entry.side, at + 1);
          const owned = EFFECTS.some((effect) => effect.lines.includes(id)) || isKeywordLine(line) || entry.inert.some((mark) => mark.line === at + 1);
          expect(owned, `${id} is owned: ${line}`).toBe(true);
        });
      }
    });
  }

  // A seeded entry (`pnpm data ledger-seed`) has no reader until its lines are read against the scan.
  it("reads every ledger entry of a playable scenario's cards against its scan", () => {
    const unread = ledger.entries.filter((entry) => dealt.has(entry.code) && entry.readBy.trim() === "").map((entry) => keyOf(entry.code, entry.side));
    expect(unread).toEqual([]);
  });

  // A scenario with every line owned waits for PLAYABLE only until its golden is pinned: while golden.test.ts exists and golden.json does not
  // (the records are done and the game is being played), it may be absent; once golden.json exists it must be listed.
  const goldenPending = (id: string): boolean => {
    const dir = path.join(ROOT, "src", "campaign", "scenarios", id);
    return existsSync(path.join(dir, "golden.test.ts")) && !existsSync(path.join(dir, "golden.json"));
  };

  it("keeps the scenarios that are not playable honest: each has a printed line nobody owns yet, or a golden still to pin", () => {
    for (const scenario of unplayable) {
      const open = openOf([...dealtCodes(campaign, [scenario], { nightmare: false })].filter((code) => !campaignCards.has(code)));
      if (open.length === 0) expect(goldenPending(scenario.id), `${scenario.id} would be playable: add it to PLAYABLE (its golden.json exists)`).toBe(true);
    }
  });

  it("keeps NIGHTMARE_PLAYABLE honest: a playable scenario's Nightmare deck with every line owned is listed, and only a playable scenario is", () => {
    for (const id of NIGHTMARE_PLAYABLE) expect(PLAYABLE, `${id} is on NIGHTMARE_PLAYABLE but not playable`).toContain(id);
    for (const scenario of nightmareUnplayable.filter((item) => PLAYABLE.includes(item.id))) {
      // Every card of the deck is read (the printed-text test holds the ledger to its scope), so an unread card cannot hide an open line.
      const codes = [...nightmareCodes([scenario])];
      for (const code of codes) expect(ledger.entries.some((entry) => entry.code === code), `${code} is ledgered`).toBe(true);
      expect(openOf(codes).length, `${scenario.id} on Nightmare would be playable: add it to NIGHTMARE_PLAYABLE`).toBeGreaterThan(0);
    }
  });

  // A printed "Forced:" line that is a replacement effect ("When 3 or more damage would be placed on Revenant, place 2 damage instead") holds for as long as its card is in play, however
  // the card came into play, so a constant record owns it: a Forced trigger on one way in (added to the staging area, engaged) would miss the others. Named one by one, with the reason.
  // 309051:constant:1 is the Bree-landers objective's "Forced: After a card from the Bree-landers deck leaves play, remove it from the game": the deck's cards are `temporary`, read as a card leaves play (core/zones.ts).
  // 302051:constant:2 is the same for Guided by Fate's "When you would shuffle a set-aside card with the encounter keyword into the encounter deck, shuffle it into the top 5 cards instead" (the flag `shufflesIntoTop`, families/eorl/fote.ts, read where the card is shuffled in).
  // 905005:constant:1 is Corsair Duelist's "When Corsair Duelist would be defeated, remove 1 resource and all damage from it instead": the flag `resourceInsteadOfDestroyed` is read as the card would be destroyed (core/destroy.ts).
  // 905101:setup:1 is the Temple of the Deceived Nightmare card's "When preparing the Island Map, instead of the normal map placement": the Nightmare card's Setup records run before the quest card's, and the flag `islandEdgeColumns` it sets is read as the map is laid out (families/island/map.ts).
  // 303088:constant:1 is Snowbank's "Forced: When progress would be placed on a quest card or on the active location, place it on a copy of Snowbank instead" (the flag `progressToSnowbank`, read where progress is placed: families/eorl/gap/snowbank.ts, through redirectProgress).
  // 905502:constant:1 is the same for "If A Murder of Crows would be destroyed, shuffle it back into the encounter deck instead" (the flag `shufflesInsteadOfDestroyed`, core/destroy.ts). Named one by one, with the reason.
  // 306192:constant:2 and 306194:constant:2 are the Forced replacements of Blood in the Isen: "When a resource token would be removed from Hasty Pursuit, move it to Ealdwulf instead" (the flag `removalToSelf`) and "When any number of resource tokens would be placed on the Fords objective, reduce that number by 1 unless ..." (the flag `placementTax`); PlaceFordsTokens and RemoveFordsTokens read them (families/eorl/isen/fords.ts). 306206:constant:1 is Chaos and Confusion's "Forced: After engaging a Dunland enemy causes its Forced effect to trigger, resolve that Forced effect a second time": the flag `repeatsEngagedForced`, read as the engagement's Forced effects are collected (families/eorl/isen/chaos.ts).
  // 505025:constant:2 and :3 are Zaca's "Forced: When a player would remove a time token from the quest due to an Orc card effect, that player retreats 2 instead" (the flag `retreatForOrcTime`, in play and in the victory display, read by mirror/replace.ts as the instruction runs).
  // 310098:constant:1 is Brawny Outlaw's "Forced: For each excess point of combat damage ..." (the flag `brandywineExcessToRaft`, read as the excess is dealt, families/defense/excess.ts).
  // 310102:constant:2 is Zealous Beaver's "Forced: When Zealous Beaver deals any amount of damage to a character you control, cancel that damage and remove X resource tokens ... instead" (the flag `brandywineDamageToRaft`, read by the family's combat.instead hook).
  // 505054:forced:1 is the second half of Fall Back!'s When Revealed line: "The next time a location is explored, discard Fall Back! and search ..." is a delayed effect the card holds in the staging area (`staysInStaging`), heard as the location is explored.
  // 307051:constant:1 is Westfarthing Rascals' "Forced: When Westfarthing Rascals would deal damage ..., discard 1 resource token from your Food objective instead" (the flag `piesFoodForDamage`, families/fellsummer/pies/combat.ts).
  // 308019:constant:2 is Orc-eyes' "If an attack by Orc-eyes would destroy a printed ally, that character gains turncoat instead": the flag `breeTurnsSlain`, read as the damage would be dealt (families/fellsummer/bree/orc-eyes.ts).
  // 308023:constant:2 is Control the Town's "Forced: If there are no progress tokens on this quest, flip it and Bree Crowd": a state of the card with no event, read by the settle sweep (families/fellsummer/bree/town.ts).
  // 308023:constant:4 is its "Forced: When a card effect would remove more progress tokens from this quest than there are on it": the flag `breeShortfall`, read as the progress is taken off (core/progress.ts).
  const REPLACEMENT_RECORDS: ReadonlySet<string> = new Set(["308023:constant:2", "308023:constant:4", "308019:constant:2", "306192:constant:2", "306194:constant:2", "306206:constant:1", "11181:constant:2", "303088:constant:1", "903501:constant:1", "905005:constant:1", "905101:setup:1", "905502:constant:1", "302051:constant:2", "505025:constant:2", "505025:constant:3", "505054:forced:1", "310098:constant:1", "310102:constant:2", "307051:constant:1", "309051:constant:1"]);

  // A constant record that is no replacement effect: it raises the table flag that makes the engine announce an event, so the card's own Forced record can hear it. 05023:constant:1 is the other half of Harbor Storehouse's Forced line (05023:A:1):
  // the flag `noteDeckDiscards` makes the engine announce a card that leaves the top of the encounter deck (families/stormcaller/zone.ts, discardedFromDeck), held while the card is in play.
  // 08066:constant:2 is the same for stage 1B's Forced line (08066:B:3): the flag `progressCanceled` makes the engine announce the progress placed on the stage as `progressReplaced` (quest/progress-replaced.ts), which its Forced record hears.
  // 21033:constant:2 is the same for Bribes' Forced line (21033:A:2): the flag `notesExploredThreat` makes the engine note the Threat an explored location had in play on the explored event (core/destroy.ts), which its "X is that location's Threat" reads.
  // 900204:constant:2 is the same for Brown Water Rats' Forced line (900204:A:2): the flag `leavingAnnounced` on each enemy without the Rat trait makes the engine announce its leaving play (core/zones.ts), which its Forced record hears.
  // 300048:constant:2 is the same for Plundered Goods' Forced line (300048:A:2): each enemy in play holds `leavingAnnounced`, so the engine announces its leaving play before its loot pile is discarded.
  // 301036:constant:1 is the table flag `claimsClues` that stage 2 holds beside its Response line (the stages 1 and 3 hold it on their own constant lines). <code>:constant:9 of the eight double-sided cards (301018 to 301025, side A) is the flag `flipsClue` on the card's Forced line "When ... is explored (defeated), flip this card over and reveal it":
// the engine flips the card in place where it would explore the location or destroy the enemy (families/eorl/clue-flip.ts, called from core/destroy.ts), as the Forced line says, so no Forced record can hear an event of a card that left play.
// 302052:constant:1, 302053:constant:1 and 302053:constant:2 are the table flags `claimsSteeds`, `capturesLeavers` and `capturesLocations` that Wild Steeds and Captured Steeds hold beside their lines ("After an enemy enters play" is a Forced record of its own, 302052:forced:1; "When an enemy (a location) leaves play"): a card that leaves play cannot hear its own leaving as a Forced effect that moves what it holds, so the settle sweep and the call in core/destroy.ts do it (families/eorl/steeds-sweep.ts, steeds.ts).
  // 500002:constant:3 is the table flag `noteQuestingProgress` that Escorted "Prisoners" holds beside its Forced line 500002:B:2 (families/alep-standalone/questing-note.ts).
  const ANNOUNCEMENT_FLAG_RECORDS: ReadonlySet<string> = new Set(["500002:constant:3", "302052:constant:1", "302053:constant:1", "302053:constant:2", "05023:constant:1", "08066:constant:2", "21033:constant:2", "300048:constant:2", "900204:constant:2", "301036:constant:1", "301018:constant:9", "301019:constant:9", "301020:constant:9", "301021:constant:9", "301022:constant:9", "301023:constant:9", "301024:constant:9", "301025:constant:9"]);

  // A constant record that is the other half of a When Revealed line whose lasting effect is recalculated as the game changes (faq.lasting-effects): 05049:whenRevealed:1 sets the flag `attackForUncommitted` until the end of the round and 05049:constant:1 counts
  // "+1 Attack for each character not currently committed" while the flag holds, because a modifier made by the When Revealed effect fixes its amount when it resolves.
  const LASTING_CONSTANT_RECORDS: ReadonlySet<string> = new Set(["05049:constant:1"]);

  // A record that carries out a second line of its card with the first, in one verb: 301029:whenRevealed:1 holds the ally under Misty Street (A:1) and returns it ready when the location leaves play (the Forced A:2), both by HoldPickedUnder `returnsReady` (families/wizards-quest/held.ts), so no record of its own hears A:2. 302049:constant:1 is the top of X for Breath of Arda's Action (A:1): the `MaxX` record its cost reads (families/misc/cost.ts). 505062:constant:2 and 505062:forced:1 carry out the Response of The Gifts of Galadriel (B:2): the first widens the hosts the player may choose when it plays or puts into play an attachment, the second pays and rewards when the attach lands on one of the added hosts (families/fellsummer/gifts.ts).
  // 307047:forced:1 is the last sentence of Burly Bouncer's When Revealed line ("When Burly Bouncer leaves play, reveal the facedown location").
  const CARRIED_OUT_WITH_RECORDS: ReadonlySet<string> = new Set(["307047:forced:1", "301029:whenRevealed:1", "302049:constant:1", "505062:constant:2", "505062:forced:1"]);

  // "Setup: Attach to a hero in play." (142015:A:1) is carried out by two records: the Setup one attaches the card, and the constant one is the host it can have afterwards (rr.attachment-cards), since the card prints no other "Attach to" line.
  const SETUP_HOST_RECORDS: ReadonlySet<string> = new Set(["142015:constant:1", "142016:constant:1", "142017:constant:1", "142018:constant:1"]);

  const lineOf = (id: string): string => printedLine(lines, id) ?? "";

  it("has a record that names a line of its own card, for every shipped record", () => {
    for (const effect of EFFECTS) {
      expect(effect.lines.length, `${effect.id} names a line`).toBeGreaterThan(0);
      for (const id of effect.lines) {
        const code = id.split(":")[0];
        expect(code, `${effect.id} claims ${id}, a line of another card`).toBe(effect.cardCode);
        const line = printedLine(lines, id);
        expect(line, `${effect.id} claims ${id}, which is not a printed line`).toBeDefined();
        // A ledger edit that shifts line numbers moves a record onto a line with another label. A record may also own an
        // unlabeled line it carries out with its labeled one (Close Call's "Doomed X." raised by its Response, 08005).
        const timings = lineTimings(line ?? "");
        const alongside = timings.has("constant") && effect.lines.some((other) => other !== id && lineTimings(lineOf(other)).has(effect.timing));
        if (!alongside && !CARRIED_OUT_WITH_RECORDS.has(effect.id) && !REPLACEMENT_RECORDS.has(effect.id) && !ANNOUNCEMENT_FLAG_RECORDS.has(effect.id) && !LASTING_CONSTANT_RECORDS.has(effect.id) && !SETUP_HOST_RECORDS.has(effect.id) && !isCampaignMarker(effect, line ?? "")) expect(timings, `${effect.id} (${effect.timing}) claims ${id}: ${line}`).toContain(effect.timing);
      }
    }
  });

  it("backs each keyword-owned inert line with a keyword on its card", () => {
    for (const entry of ledger.entries) {
      for (const mark of entry.inert.filter((item) => item.keyword)) {
        const keywords = (byCode.get(entry.code)?.keywords ?? {}) as Record<string, unknown>;
        expect(keywords[mark.keyword ?? ""], `${entry.code}.${entry.side} line ${mark.line} names ${mark.keyword}`).toBeTruthy();
      }
    }
  });

  it("leaves no inert line that a record also claims", () => {
    for (const entry of ledger.entries) {
      for (const mark of entry.inert) {
        const id = lineId(entry.code, entry.side, mark.line);
        expect(EFFECTS.some((effect) => effect.lines.includes(id) && !isCampaignMarker(effect, entry.lines[mark.line - 1] ?? "")), `${id} is inert and implemented`).toBe(false);
      }
    }
  });
});

describe("generated and authored records", () => {
  const regenerated = generateEffects(cards, scenarios, campaign, lines);
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

  it("match what the templates write today", () => {
    expect([...GENERATED_EFFECTS].sort(byId)).toEqual([...regenerated.effects].sort(byId));
  });

  it("are all in the barrel pnpm data build writes (src/effects/generated/authored.ts), in campaign order", () => {
    const authored = path.join(ROOT, "src", "effects", "authored");
    const fresh = renderAuthoredBarrel(authoredOrder(authoredFileNames(authored), loadCampaignsInOrder(), scenarios));
    expect(readFileSync(path.join(ROOT, "src", "effects", "generated", "authored.ts"), "utf8"), "run pnpm data build").toBe(fresh);
  });

  it("list every printed line still without a record in open-lines.ts (pnpm effects open rewrites it)", () => {
    // Every built campaign, as pnpm effects open reads them: a campaign with XP also deals the Hard/Expert Mode card.
    expect(OPEN_LINES).toEqual(openLines(cards, lines, loadCampaigns(), scenarios, EFFECTS));
  });

  it("agree with the app's not-applied check on every pool card: it names the open lines, and no other", () => {
    const check = textCheck(EFFECTS, shippedLedger());
    const pool = cards.filter(isPoolCard);
    const fromApp = pool.flatMap((card) => unappliedLines(card.code, card.text, check, card.back?.text ?? null).map((line) => line.id ?? `${card.code}:?`));
    const poolCodes = new Set(pool.map((card) => card.code));
    expect(fromApp.sort()).toEqual(OPEN_LINES.filter((id) => poolCodes.has(id.split(":")[0] ?? "")).sort());
  });

  it("replace each other only where AUTHORED_REPLACES says so", () => {
    const generatedIds = new Set(GENERATED_EFFECTS.map((effect) => effect.id));
    const overlapping = AUTHORED_EFFECTS.filter((effect) => generatedIds.has(effect.id)).map((effect) => effect.id);
    expect([...overlapping].sort()).toEqual([...AUTHORED_REPLACES].sort());
    expect(new Set(EFFECTS.map((effect) => effect.id)).size).toBe(EFFECTS.length);
  });

  it("leave only authored records for the lines no template reads", () => {
    expect(regenerated.effects.length).toBeGreaterThan(30);
    for (const line of regenerated.unmatched.filter((item) => dealt.has(item.card.code))) {
      const [code, side, n] = line.lineId.split(":");
      const inert = ledger.byKey.get(keyOf(code ?? "", side ?? ""))?.inert.some((mark) => mark.line === Number(n)) ?? false;
      expect(inert || EFFECTS.some((effect) => effect.lines.includes(line.lineId)), `${line.lineId} ${line.line}`).toBe(true);
    }
  });
});
