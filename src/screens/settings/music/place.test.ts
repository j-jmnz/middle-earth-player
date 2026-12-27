import { describe, expect, it } from "vitest";

import { linkedScenario, listPlace, placeAbove, placeHref, scenarioAt, scenarioPlace } from "./place";

describe("the places under the Sound page", () => {
  const place = scenarioPlace("helms-deep");

  it("opens a scenario from the scenarios' list and goes back to it, then to Sound", () => {
    expect(scenarioAt(place)).toBe("helms-deep");
    expect(placeAbove(place)).toBe("scenarios");
    expect(placeAbove("scenarios")).toBeNull();
    expect(placeAbove("playlist")).toBeNull();
  });

  it("gives each place its own address", () => {
    expect(placeHref(place)).toEqual({ pathname: "/settings/music/scenarios/[scenario]", params: { scenario: "helms-deep" } });
    expect(placeHref("scenarios")).toEqual({ pathname: "/settings/music/[list]", params: { list: "scenarios" } });
  });

  it("reads a link, and opens the scenarios' list for a scenario the list does not hold", () => {
    expect(linkedScenario("helms-deep")).toBe(place);
    expect(linkedScenario("no-such-scenario")).toBe("scenarios");
    // Fan-made, and this build shows no fan-made content.
    expect(linkedScenario("ambush-at-erelas")).toBe("scenarios");
    expect(linkedScenario(undefined)).toBe("scenarios");
    expect(listPlace("playlist")).toBe("playlist");
    expect(listPlace("other")).toBeUndefined();
  });
});
