// What the bot makes of a post request (feat-card.ts): the card's fields from the generated lists, the embed, and the line that names the player without a ping.
import { describe, expect, it } from "vitest";

import { contentOf, embedOf, fieldsOf, plainName, type PostRequest } from "./feat-card.ts";

const DAY = { year: 2026, month: 12, day: 10 };
const game = { scenarioId: "passage-through-mirkwood", seats: [["01001", "01005", "01004"]], difficulty: "Normal", rounds: 9 };
const hunters: PostRequest = { kind: "feat", id: "the-three-hunters", earnedOn: DAY, game };

describe("fieldsOf", () => {
  it("builds a feat's card from the lists, with its game", () => {
    const fields = fieldsOf(hunters);
    expect(fields).toMatchObject({ kind: "feat", label: "Silver", badge: "the-three-hunters", name: "The Three Hunters", condition: "Win with Aragorn, Legolas and Gimli among your heroes." });
    expect(fields?.game).toMatchObject({ mode: "True solo", difficulty: "Normal", rounds: 9, scenario: { name: "Passage Through Mirkwood", fanMade: false } });
    expect(fields?.game?.seats[0]?.heroes.map((hero) => hero.name)).toEqual(["Aragorn", "Legolas", "Gimli"]);
  });

  it("carries the house rule number of a game to the card's game", () => {
    const fields = fieldsOf({ ...hunters, game: { ...game, difficulty: "Easy", startingResources: 2 } });
    expect(fields?.game).toMatchObject({ difficulty: "Easy", startingResources: 2 });
    expect(fieldsOf(hunters)?.game).not.toHaveProperty("startingResources");
  });

  it("carries the Progression mark of a game to the card's game", () => {
    expect(fieldsOf({ ...hunters, game: { ...game, progression: true } })?.game).toMatchObject({ progression: true });
    expect(fieldsOf(hunters)?.game).not.toHaveProperty("progression");
  });

  it("says two seats are two-handed and marks a fan-made scenario", () => {
    const two = fieldsOf({ ...hunters, game: { ...game, scenarioId: "the-horse-lords-ire", seats: [["01001"], ["01005"]] } });
    expect(two?.game).toMatchObject({ mode: "Two-handed", scenario: { fanMade: true } });
  });

  it("gives a feat of many games no game, whatever the request holds", () => {
    expect(fieldsOf({ kind: "feat", id: "spider-slayer", earnedOn: DAY, game })?.game).toBeNull();
  });

  it("gives a feat of one game with no game in the request none either", () => {
    expect(fieldsOf({ ...hunters, game: null })?.game).toBeNull();
  });

  it("builds a printed achievement's card from its printed name and line, never as a feat", () => {
    const fields = fieldsOf({ kind: "printed", id: "ered-mithrin.see-no-evil", earnedOn: DAY, game });
    expect(fields).toMatchObject({ kind: "printed", name: "See No Evil", label: "Ered Mithrin", badge: "seal-ered-mithrin", game: null });
  });

  it("refuses an id, a scenario or a hero that is not in the lists", () => {
    expect(fieldsOf({ ...hunters, id: "not-a-feat" })).toBeNull();
    expect(fieldsOf({ kind: "printed", id: "the-three-hunters", earnedOn: DAY, game: null })).toBeNull();
    expect(fieldsOf({ kind: "feat", id: "the-three-hunters", earnedOn: DAY, game: { ...game, scenarioId: "nowhere" } })).toBeNull();
    expect(fieldsOf({ ...hunters, game: { ...game, seats: [["01001", "99999"]] } })).toBeNull();
    expect(fieldsOf({ ...hunters, game: { ...game, seats: [] } })).toBeNull();
    expect(fieldsOf({ ...hunters, game: { ...game, seats: [[]] } })).toBeNull();
  });
});

describe("embedOf", () => {
  it("shows the name, the condition, the scenario, the heroes and the game as fields", () => {
    const embed = embedOf(fieldsOf(hunters)!);
    expect(embed.title).toBe("The Three Hunters");
    expect(embed.image.url).toBe("attachment://card.png");
    expect(embed.fields.map((field) => [field.name, field.value])).toEqual([
      ["Feat", "Silver feat"],
      ["Condition", "Win with Aragorn, Legolas and Gimli among your heroes."],
      ["Scenario", "Passage Through Mirkwood"],
      ["Game", "True solo · Normal · 9 rounds"],
      ["Heroes", "Aragorn · Legolas · Gimli"],
    ]);
  });

  it("numbers the seats of a two-handed game and marks a fan-made scenario with the app's word", () => {
    const embed = embedOf(fieldsOf({ ...hunters, game: { ...game, scenarioId: "the-horse-lords-ire", seats: [["01001"], ["01005"]] } })!);
    expect(embed.fields.find((field) => field.name === "Heroes")?.value).toBe("Seat 1: Aragorn\nSeat 2: Legolas");
    expect(embed.fields.find((field) => field.name === "Scenario")?.value).toMatch(/ \(fan-made\)$/);
  });

  it("has no game fields for a feat of many games and calls a printed achievement an achievement", () => {
    const many = embedOf(fieldsOf({ kind: "feat", id: "spider-slayer", earnedOn: DAY, game: null })!);
    expect(many.fields.map((field) => field.name)).toEqual(["Feat", "Condition"]);
    const printed = embedOf(fieldsOf({ kind: "printed", id: "ered-mithrin.see-no-evil", earnedOn: DAY, game: null })!);
    expect(printed.fields.map((field) => field.name)).toEqual(["Achievement", "Printed line"]);
    expect(JSON.stringify(printed)).not.toMatch(/\bfeats?\b/i);
  });

  it("holds every field value to Discord's 1024 characters", () => {
    const fields = { ...fieldsOf(hunters)!, condition: "x".repeat(3000) };
    expect(embedOf(fields).fields.every((field) => field.value.length <= 1024)).toBe(true);
  });
});

describe("contentOf", () => {
  it("names the player in text, never as a mention", () => {
    const fields = fieldsOf(hunters)!;
    expect(contentOf(fields, "Frodo")).toBe("**Frodo** earned the feat **The Three Hunters**");
    expect(plainName("<@123> @everyone *hi*\n_x_")).not.toMatch(/(?<!\\)[@*_<]/);
    expect(contentOf(fields, "")).toBe("**A player** earned the feat **The Three Hunters**");
    expect(plainName("y".repeat(200)).length).toBeLessThanOrEqual(80);
  });

  it("says a printed achievement is completed, not earned as a feat", () => {
    expect(contentOf(fieldsOf({ kind: "printed", id: "ered-mithrin.see-no-evil", earnedOn: DAY, game: null })!, "Sam")).toBe("**Sam** completed the achievement **See No Evil**");
  });
});
