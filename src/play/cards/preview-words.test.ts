import { describe, expect, it } from "vitest";

import { chipLabel, listHeading, previewValue, rowLabel, rowName, stateWord } from "./preview-words.ts";

const earlier = { name: "Three is Company", title: "Stage 1B", detail: "Three is Company", role: "Earlier stage" };
const side = { name: "Flight to the Ford", role: "Attachment" };

describe("the preview's words", () => {
  it("announces an earlier stage with its place, name and position when the card steps", () => {
    expect(previewValue(earlier, 1, 3)).toBe("Stage 1B, Three is Company, 2 of 3");
    expect(previewValue({ name: "Flight to the Ford" }, 0, 2)).toBe("Flight to the Ford, 1 of 2");
    expect(previewValue({ name: "Flight", title: "Flight to the Ford · 2 / 8", detail: "Won some other way" }, 0, 2)).toBe("Flight to the Ford · 2 / 8, Won some other way, 1 of 2");
  });

  it("heads the list for the earlier stages it holds", () => {
    expect(listHeading([{ name: "a" }, earlier], 0)).toBe("This stage and before");
    expect(listHeading([earlier, earlier], 1)).toBe("Earlier stages");
    expect(listHeading([{ name: "a" }, side], 0)).toBe("With it");
    expect(listHeading([{ name: "a" }, side], 1)).toBe("The card and what is with it");
  });

  it("reads an earlier stage's row as its place and name", () => {
    expect(rowName(earlier)).toBe("Stage 1B · Three is Company");
    expect(rowName(side)).toBe("Flight to the Ford");
  });

  it("gives a chip the stage place", () => {
    expect(chipLabel(earlier)).toBe("Stage 1B, Three is Company, Earlier stage");
    expect(chipLabel(side)).toBe("Flight to the Ford, Attachment");
    expect(chipLabel({ name: "Frodo" })).toBe("Frodo");
  });

  it("says whether an attachment is ready or exhausted, and nothing for one that never exhausts", () => {
    expect(stateWord({ name: "Steward of Gondor", state: "ready" })).toBe("Ready");
    expect(stateWord({ name: "Unexpected Courage", state: "exhausted" })).toBe("Exhausted");
    expect(stateWord({ name: "Celebrían's Stone" })).toBeNull();
    expect(chipLabel({ name: "Unexpected Courage", role: "Attachment", state: "exhausted" })).toBe("Unexpected Courage, Attachment, Exhausted");
    expect(rowLabel({ name: "Steward of Gondor", role: "Attachment", state: "ready" })).toBe("Steward of Gondor, Attachment, Ready");
    expect(rowLabel({ name: "Celebrían's Stone", role: "Attachment" })).toBeNull();
  });
});
