// The answers of a deal older than BOON_DEAL_VERSION, fitted to a search as it now stands (boon-choices.ts, fitOldAnswer; 10193:A:2).
import { describe, expect, it } from "vitest";

import { fitOldAnswer } from "./boon-choices.ts";

const fitted = (answers: readonly string[], before: readonly string[], now: readonly string[]): string[] => {
  const out = [...answers];
  fitOldAnswer(out, before, now);
  return out;
};

describe("fitOldAnswer", () => {
  it("adds a skip for a seat that was not asked then, and keeps the answers after it", () => {
    expect(fitted(["10189"], [], ["10157"])).toEqual(["skip", "10189"]);
  });

  it("drops the old answer of a seat that is not asked now", () => {
    expect(fitted(["10161", "10190"], ["10161"], [])).toEqual(["10190"]);
  });

  it("reads a card the search no longer offers as a skip", () => {
    expect(fitted(["10161", "10190"], ["10161", "10189"], ["10189"])).toEqual(["skip", "10190"]);
  });

  it("leaves an answer that still stands, and the answers of a seat asked neither then nor now", () => {
    expect(fitted(["10190"], ["10190"], ["10190", "10157"])).toEqual(["10190"]);
    expect(fitted(["skip"], ["10190"], ["10190"])).toEqual(["skip"]);
    expect(fitted(["10190"], [], [])).toEqual(["10190"]);
  });
});
