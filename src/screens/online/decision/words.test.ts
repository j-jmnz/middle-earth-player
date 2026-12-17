// The words of the decision cue and the turn mark: the head, the other player's move in the table's own words, the tab's title and the notification's body.
import { describe, expect, it } from "vitest";

import { cueLine, moveWordsOf, noticeBody, tabTitle, turnOtherLabel, turnYouLabel } from "./words";
import { wordsNow } from "../../../ui/words";

const card = (id: string): string => ({ a: "Frodo Baggins", b: "Sam Gamgee" })[id] ?? id;

describe("the decision cue's words", () => {
  it("heads the line with Your decision, then the other player's move", () => {
    expect(wordsNow().onDeCueTitle).toBe("Your decision");
    expect(cueLine("Sam", "Passed", wordsNow())).toBe("Your decision · Sam: Passed");
    expect(cueLine("Sam", null, wordsNow())).toBe("Your decision");
  });

  it("names the scenario in the tab's title and the move in the notification", () => {
    expect(tabTitle("Passage Through Mirkwood", wordsNow())).toBe("Your decision · Passage Through Mirkwood");
    expect(noticeBody("Sam", "Passed", wordsNow())).toBe("Sam: Passed");
    expect(noticeBody("Sam", null, wordsNow())).toBe("Sam made a move. The table waits for you.");
  });

  it("tells a screen reader whose decision the table waits for", () => {
    expect(turnYouLabel(true, wordsNow())).toBe("You, your decision");
    expect(turnYouLabel(false, wordsNow())).toBe("You");
    expect(turnOtherLabel("Sam", true, wordsNow())).toBe("Sam, deciding");
    expect(turnOtherLabel("Sam", false, wordsNow())).toBe("Sam");
  });

  it("words a move as the table does, and says nothing for an intent the table has no words for", () => {
    expect(moveWordsOf({ type: "Pass" }, card)).toBe("Passed");
    expect(moveWordsOf({ type: "Commit", cardIds: ["a", "b"] }, card)).toBe("Frodo Baggins, Sam Gamgee committed to the quest");
    expect(moveWordsOf({ type: "Resign" }, card)).toBeNull();
  });
});
