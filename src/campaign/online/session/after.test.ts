// What the session sends after the game (docs/architecture.md, Room server, After the game): Play again carries the seat's pick and a thanks goes as an id, both only to a room that sent `RoomView.after` (an older room's strict schema
// refuses them), and the thanks is read from the room's picture.
import { beforeAll, describe, expect, it } from "vitest";

import { onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";

let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
}, 60_000);

const PICK = { scenarioId: "journey-along-the-anduin", difficulty: "Normal", keep: true };
const CODE = "fresh_code_abcdefghij_";

describe("Play again with a pick", () => {
  it("sends the pick to a room that reads it, and both seats read it back", () => {
    const net = kit.net({ phrases: [true, true] });
    const [a, b] = net.peers;
    net.act(a, { type: "again", code: CODE, pick: PICK });
    expect(a.sent.at(-1)).toEqual({ type: "again", code: CODE, pick: PICK });
    expect(b.session.room?.after?.pick).toEqual(PICK);
    expect(b.session.room?.next).toBe(CODE);
  });

  it("sends the code alone to a room that does not (an older room refuses a field it does not know)", () => {
    const net = kit.net({ phrases: [false, true] });
    const [a, b] = net.peers;
    expect(a.session.room?.after).toBeUndefined();
    net.act(a, { type: "again", code: CODE, pick: PICK });
    expect(a.sent.at(-1)).toEqual({ type: "again", code: CODE });
    expect(b.session.room?.next).toBe(CODE);
    expect(b.session.room?.after?.pick).toBeUndefined();
  });
});
