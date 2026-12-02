import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment temple-of-the-deceived --landscape`; test/harness/screens.ts).
export const screens: ScreenMoment[] = [
  {
    name: "nightmare-map",
    note: "The Temple of the Deceived Nightmare (905101:A:2): the Island Map has six columns, the Edge of the Temple locations in the fourth and fifth and the three Temple locations in the sixth; the chip, the panel and the cards in the staging area draw six cells across.",
    layout: {
      phase: "Travel",
      island: {
        cells: ["12072", "12073", "12074", "905102", "905103", "12068", "12073", "11074", "12072", "905103", "905104", "12069", "12074", "11072", "11073", "905104", "905102", "12069"],
        covered: [3, 4, 5, 9, 10, 11, 15, 16, 17],
        at: 7,
        explored: [0],
      },
    },
  },
];
