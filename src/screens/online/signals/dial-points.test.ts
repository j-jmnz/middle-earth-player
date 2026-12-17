import { describe, expect, it } from "vitest";

import { spotAt } from "../../../play/layout/spots";
import { attentionOf } from "../../../play/store/attention";
import { placesOf, subscribePlaces } from "../../../play/store/spot-reads";
import { twoHanded } from "../../../play/store/seat-fixture";
import { createTableStore } from "../../../play/store/store";

import { dialPoints } from "./dial-points";

const { state, ctx } = twoHanded();
const made = () => createTableStore({ ctx, game: state });
const dials = [{ spot: "threat:0" as const, rect: { x: 8, y: -48, w: 90, h: 44 } }, { spot: "threat:1" as const, rect: { x: 110, y: -48, w: 90, h: 44 } }];

describe("the dials as places of an online table", () => {
  it("are listed with the canvas's places once the bar publishes them, and are told to the readers", () => {
    const table = made();
    let told = 0;
    subscribePlaces(table, () => (told += 1));
    dialPoints(table, false).publish(dials);
    expect(placesOf(table).spots).toEqual(dials);
    dialPoints(table, false).publish(dials);
    expect(told).toBe(1);
    dialPoints(table, false).publish([]);
    expect(placesOf(table).spots).toEqual([]);
  });

  it("send a long press on a seat's dial to the layer as a point inside that dial", () => {
    const table = made();
    const points: [number, number][] = [];
    attentionOf(table).onHold((x, y) => void points.push([x, y]));
    const bits = dialPoints(table, false);
    bits.publish(dials);
    bits.hold?.(1);
    expect(points).toHaveLength(1);
    expect(spotAt(placesOf(table).spots, ...(points[0] as [number, number]))?.spot).toBe("threat:1");
    // The menu opens at the canvas's top edge, under the dial, never above it.
    expect(points[0]?.[1]).toBeLessThan(0);
  });

  it("do nothing for a dial the bar did not publish", () => {
    const table = made();
    let heard = 0;
    attentionOf(table).onHold(() => (heard += 1));
    dialPoints(table, false).hold?.(0);
    expect(heard).toBe(0);
  });

  it("give a spectator no long press", () => {
    expect(dialPoints(made(), true).hold).toBeUndefined();
  });
});
