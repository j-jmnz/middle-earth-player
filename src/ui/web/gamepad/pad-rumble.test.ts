// The haptics on a gamepad (pad-rumble.ts, haptics.canvaskit.ts): each tick shakes the pad in use, under the Vibration setting.
import { afterEach, describe, expect, it, vi } from "vitest";

import * as haptics from "../haptics.canvaskit.ts";
import { tableSettings } from "../../table-settings.ts";
import { RUMBLES } from "./pad-rumble.ts";
import { setPadActive } from "./pad-store.ts";

const shakes = vi.hoisted(() => [] as [number, number][]);
vi.mock("./pad-loop.ts", () => ({ rumble: (strength: number, ms: number) => shakes.push([strength, ms]) }));
vi.mock("../../haptics", () => ({ tickArmed: () => undefined, tickSent: () => undefined, tickRefused: () => undefined, tickLand: () => undefined, tickToken: () => undefined, tickImpact: () => undefined, tickDecision: () => undefined }));

afterEach(() => {
  shakes.length = 0;
  setPadActive(false);
  tableSettings.getState().update({ haptics: true });
});

describe("the pad's rumble", () => {
  it("plays each tick as its own shake, short and weak", () => {
    setPadActive(true);
    for (const tick of [haptics.tickArmed, haptics.tickSent, haptics.tickRefused, haptics.tickLand, haptics.tickToken, haptics.tickImpact, haptics.tickDecision]) tick();
    const { armed, sent, refused, land, token, impact, decision } = RUMBLES;
    expect(shakes).toEqual([armed, sent, refused, land, token, impact, decision].map(({ strength, ms }) => [strength, ms]));
    for (const [strength, ms] of shakes) {
      expect(strength).toBeLessThanOrEqual(0.6);
      expect(ms).toBeLessThanOrEqual(120);
    }
  });

  it("is still with Vibration off, and while another input is in use", () => {
    haptics.tickSent();
    setPadActive(true);
    tableSettings.getState().update({ haptics: false });
    haptics.tickSent();
    expect(shakes).toEqual([]);
  });
});
