// The phases a reminder may name are written three times, since the account server and the bot import nothing from `src/` (accounts/remind-at.ts, discord/remind.ts, src/screens/online/remind/at.ts). This holds the lists equal.
import { describe, expect, it } from "vitest";

import { REMIND_PHASES } from "../../accounts/remind-at.ts";
import { REMIND_PHASE_WORDS } from "../../discord/remind.ts";
import { REMIND_PHASES as APP_PHASES, remindAtOf } from "../../src/screens/online/remind/at";

describe("the phases of a reminder", () => {
  it("are the same list in the account server, the bot and the app", () => {
    expect([...REMIND_PHASES]).toEqual(Object.keys(REMIND_PHASE_WORDS));
    expect([...APP_PHASES]).toEqual([...REMIND_PHASES]);
  });

  it("are every phase of a round the engine has, so the app can name each", () => {
    const phases = ["Beginning of round", "Resource", "Planning", "Quest", "Travel", "Encounter", "Combat", "Refresh", "End of round"] as const;
    expect(phases.map((phase) => remindAtOf({ round: 1, phase })?.phase)).toEqual([...REMIND_PHASES]);
    expect(remindAtOf({ round: 0, phase: "Setup" })).toBeNull();
    expect(remindAtOf({ round: 0, phase: "Mulligan" })).toBeNull();
  });
});
