// What a game card and a family card share (share-cards.ts): a game's result in the app's words, its score only for a win, the feats it earned in order, heroes by name with the fan-made mark; a family's own count and
// every feat of it, earned or not, in the catalogue's order. Both name their picture and the panel treats them as cards with no Discord post.
import { describe, expect, it } from "vitest";

import { FEAT_BY_ID, FEATS } from "../../../campaign/feats/catalogue";
import { cardText } from "../../../campaign/feats/share/text";
import type { ShareName } from "../../../campaign/feats/share/fields";
import { familyCount } from "../../../campaign/feats/share/card-fields";
import { runOf } from "../../../../test/harness/feats/runs";
import { familyFields, gameFields } from "./share-cards";
import { isFeatCard } from "./share-fields";
import { cardSubject, drawKey, pictureName, shareTitle } from "./share-words";

const feat = (id: string) => {
  const found = FEAT_BY_ID.get(id);
  if (!found) throw new Error(id);
  return found;
};
const AT = new Date(2026, 11, 10, 23, 30).getTime();
const ON = { year: 2026, month: 12, day: 10 };
const scenario: ShareName = { name: "Journey Along the Anduin", fanMade: false };
const hero = (code: string): ShareName => ({ name: code.toUpperCase(), fanMade: code === "x" });
const won = runOf({ id: "r1", scenarioId: "journey-along-the-anduin", seatCount: 2, rounds: 9, score: 164, endedAt: AT, heroes: [["a", "b", "x"], ["d"]], setup: { difficulty: "Normal", modeCard: null, seats: [] } });

describe("a game's fields", () => {
  it("carries the result, the score, the rounds, the heroes by name and the feats earned, in order", () => {
    const f = gameFields(won, [feat("the-three-hunters"), feat("spider-slayer")], scenario, hero, 0);
    expect(f).toMatchObject({ kind: "game", outcome: "won", score: 164, endedOn: ON });
    expect(f.game).toMatchObject({ rounds: 9, mode: "Two-handed", difficulty: "Normal" });
    expect(f.feats).toEqual([{ badge: "the-three-hunters", name: "The Three Hunters" }, { badge: "spider-slayer", name: "Spider Slayer" }]);
    expect(cardText(f)).toContain("Heroes: A · B · X (fan-made) / D");
  });

  it("gives a loss no score, and a game that earned no feat none", () => {
    const f = gameFields({ ...won, result: "lost", score: null, lossCause: "Threat reached 50" }, [], scenario, hero, 0);
    expect(f).toMatchObject({ outcome: "lost", score: null, feats: [] });
  });

  it("calls a win that ended when the last player fell an end", () => {
    expect(gameFields({ ...won, lossCause: "Every player fell" }, [], scenario, hero, 0).outcome).toBe("ended");
  });

  it("dates a run with no end time at the time given", () => {
    expect(gameFields({ ...won, endedAt: null }, [], scenario, hero, AT).endedOn).toEqual(ON);
  });

  it("is a card of its own: no post, a title, a picture name and a key of its own", () => {
    const f = gameFields(won, [], scenario, hero, 0);
    expect(isFeatCard(f)).toBe(false);
    expect(shareTitle(f)).toBe("Share this game");
    expect(cardSubject(f)).toBe("Journey Along the Anduin");
    expect(pictureName(f, "dark", "story")).toBe("journey-along-the-anduin-won-dark-story.png");
    expect(drawKey(f, "dark", "story")).not.toBe(drawKey(gameFields(won, [feat("spider-slayer")], scenario, hero, 0), "dark", "story"));
  });
});

describe("a family's fields", () => {
  const earned = new Map([["the-three-hunters", AT], ["many-paths", AT]]);

  it("holds every feat of the family in the catalogue's order, each with whether it is earned, and its own count", () => {
    const f = familyFields("silver", earned, AT);
    const own = FEATS.filter((one) => one.tier === "silver");
    expect(f).toMatchObject({ kind: "family", label: "Silver", subtitle: "Many paths", madeOn: ON });
    expect(f.feats.map((one) => one.badge)).toEqual(own.map((one) => one.id));
    expect(f.feats.filter((one) => one.earned).map((one) => one.badge)).toEqual(own.filter((one) => earned.has(one.id)).map((one) => one.id));
    expect(familyCount(f).words).toBe(`${familyCount(f).earned} of ${own.length} earned`);
  });

  it("is the whole family whatever the Show choice hides, and a feat of another family is not in it", () => {
    const f = familyFields("slayer", earned, AT);
    expect(f.feats.some((one) => one.badge === "the-three-hunters")).toBe(false);
    expect(f.feats.every((one) => !one.earned)).toBe(true);
  });

  it("is a card of its own: no post, a title and a picture name", () => {
    const f = familyFields("silver", earned, AT);
    expect(isFeatCard(f)).toBe(false);
    expect(shareTitle(f)).toBe("Share this family");
    expect(pictureName(f, "light", "post")).toBe("silver-feats-light-post.png");
    expect(cardText(f)).toMatch(/^Silver · Many paths\n\d+ of \d+ earned\nEarned: /);
  });
});
