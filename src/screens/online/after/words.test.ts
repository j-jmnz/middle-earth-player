// The words of the result after an online game (words.ts): every thanks id has words, the lines name the player and the choice, and the closed list of ids matches the words (docs/online-chat-duties.md, Thanks after a game).
import { describe, expect, it } from "vitest";

import { THANKS } from "../../../campaign/online/protocol";
import { thanksWords, againChosen, againSheetTitle, playChoiceHarder, playChoiceNext, playChoiceSame, thankNote, thankSent, thankTitle, thankedYou } from "./words";
import { wordsNow } from "../../../ui/words";

describe("the thanks", () => {
  it("has words for each id of the protocol and for no other", () => {
    expect(Object.keys(thanksWords()).sort()).toEqual([...THANKS].sort());
    expect(THANKS.map((say) => thanksWords()[say])).toEqual(["Good partner", "Good plans", "Patient teacher"]);
  });

  it("names the player the row thanks and says what was sent", () => {
    expect(thankTitle("Sam", wordsNow())).toBe("Thank Sam");
    expect(thankNote("Sam", wordsNow())).toBe("Only Sam sees your thanks.");
    expect(thankSent("Sam", "goodPartner")).toBe("You thanked Sam: Good partner.");
    expect(thankedYou("Sam", "patientTeacher")).toBe("Sam thanks you: Patient teacher.");
  });
});

describe("Play again", () => {
  it("names the choice on the button and on the other player's result", () => {
    expect(againSheetTitle("Sam", wordsNow())).toBe("Play again with Sam");
    expect(playChoiceNext("Journey Along the Anduin", wordsNow())).toBe("Play Journey Along the Anduin");
    expect(playChoiceSame("Passage Through Mirkwood", wordsNow())).toBe("Play Passage Through Mirkwood again");
    expect(playChoiceHarder("Passage Through Mirkwood", "Nightmare", wordsNow())).toBe("Play Passage Through Mirkwood on Nightmare");
    expect(againChosen("Journey Along the Anduin", "Normal", true, wordsNow())).toBe("Journey Along the Anduin · Normal · Same decks");
    expect(againChosen("Journey Along the Anduin", "Normal", false, wordsNow())).toBe("Journey Along the Anduin · Normal");
  });
});
