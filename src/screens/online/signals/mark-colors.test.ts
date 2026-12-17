// Each colour of the other player's marks keeps its chip's label at 4.5:1 against its fill on every theme.
import { describe, expect, it } from "vitest";

import { luminance } from "../../kit/colour-math";
import { tableTokensByTheme } from "../../../ui/tokens";
import { MARK_COLOR_OPTIONS } from "../../../ui/table-settings";
import { markColors } from "./mark-colors";

const ratio = (a: string, b: string): number => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high! + 0.05) / (low! + 0.05);
};

describe("mark colours", () => {
  it("keeps every chip's label at 4.5:1 on every theme", () => {
    for (const [theme, tokens] of Object.entries(tableTokensByTheme)) {
      for (const option of MARK_COLOR_OPTIONS) {
        const colors = markColors(tokens, option, theme === "light");
        expect(ratio(colors.fill, colors.ink), `${theme} ${option}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps the spirit blue as the default", () => {
    const dark = tableTokensByTheme.dark;
    expect(markColors(dark, "blue", false)).toEqual({ ring: dark.spirit, fill: dark.spiritInk, ink: dark.night });
  });
});
