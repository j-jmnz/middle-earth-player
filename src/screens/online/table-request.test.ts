// The Resign request in the dock: the other player's is a decision (Keep playing first, Agree second and armed), the player's own waits with Withdraw, and no other proposal is one.
import { describe, expect, it } from "vitest";

import { givenRequest, takeConfirmRequest, requestOf, stoppedRequest, takeRequest } from "./table-request";

describe("requestOf", () => {
  it("offers Keep playing as the primary and Agree as a second tap, and sends the answers", () => {
    const sent: boolean[] = [];
    const request = requestOf({ seat: 0, what: { kind: "resign" } }, 1, "Anna", (ok) => sent.push(ok));
    expect(request?.title).toBe("Anna asks to resign. If you agree, the game ends as a loss.");
    expect(request?.primary?.label).toBe("Keep playing");
    expect(request?.secondary.map((button) => [button.label, button.arm])).toEqual([["Agree", true]]);
    request?.answer(request.primary!);
    request?.answer(request.secondary[0]!);
    expect(sent).toEqual([false, true]);
  });

  it("shows the player's own request with Withdraw, which takes it back", () => {
    const sent: boolean[] = [];
    const request = requestOf({ seat: 1, what: { kind: "resign" } }, 1, "Anna", (ok) => sent.push(ok));
    expect(request?.title).toBe("Waiting for Anna to answer your request to resign.");
    expect(request?.primary).toBeNull();
    expect(request?.secondary.map((button) => button.label)).toEqual(["Withdraw"]);
    request?.answer(request.secondary[0]!);
    expect(sent).toEqual([false]);
  });

  it("offers a request to turn on Open hands with Keep hands closed first and Agree second, and shows the asker a Withdraw", () => {
    const sent: boolean[] = [];
    const asked = requestOf({ seat: 0, what: { kind: "option", option: "openHands" } }, 1, "Anna", (ok) => sent.push(ok));
    expect(asked?.title).toBe("Anna asks to turn on Open hands.");
    expect(asked?.note).toBe("You would each see the other's hand.");
    expect(asked?.primary?.label).toBe("Keep hands closed");
    expect(asked?.secondary.map((button) => [button.label, button.arm])).toEqual([["Agree", false]]);
    asked?.answer(asked.primary!);
    asked?.answer(asked.secondary[0]!);
    const own = requestOf({ seat: 1, what: { kind: "option", option: "openHands" } }, 1, "Anna", (ok) => sent.push(ok));
    expect(own?.title).toBe("Waiting for Anna to agree to Open hands.");
    expect(own?.primary).toBeNull();
    own?.answer(own.secondary[0]!);
    expect(sent).toEqual([false, true, false]);
  });

  it("asks about a change of Spectators both ways, with the same two answers and a Withdraw for the asker", () => {
    const sent: boolean[] = [];
    const on = requestOf({ seat: 0, what: { kind: "option", option: "spectators", value: true } }, 1, "Anna", (ok) => sent.push(ok));
    expect(on?.title).toBe("Anna asks to turn on Spectators.");
    expect(on?.note).toBe("Signed-in players could watch this table.");
    expect(on?.primary?.label).toBe("Keep Spectators off");
    const off = requestOf({ seat: 0, what: { kind: "option", option: "spectators", value: false } }, 1, "Anna", (ok) => sent.push(ok));
    expect(off?.title).toBe("Anna asks to turn off Spectators.");
    expect(off?.note).toBe("Everyone who watches would be removed.");
    expect(off?.primary?.label).toBe("Keep Spectators on");
    off?.answer(off.primary!);
    off?.answer(off.secondary[0]!);
    const own = requestOf({ seat: 1, what: { kind: "option", option: "spectators", value: false } }, 1, "Anna", (ok) => sent.push(ok));
    expect(own?.title).toBe("Waiting for Anna to agree to turn off Spectators.");
    expect(own?.primary).toBeNull();
    expect(own?.secondary.map((button) => button.label)).toEqual(["Withdraw"]);
    own?.answer(own.secondary[0]!);
    expect(sent).toEqual([false, true, false]);
  });

  it("is none for another proposal, no proposal or a spectator", () => {
    expect(requestOf({ seat: 0, what: { kind: "option" } }, 1, "Anna", () => undefined)).toBeNull();
    expect(requestOf(null, 1, "Anna", () => undefined)).toBeNull();
    expect(requestOf({ seat: 0, what: { kind: "resign" } }, null, "Anna", () => undefined)).toBeNull();
  });
});

describe("the dock's decisions about a seat", () => {
  it("offers a given seat as Continue two-handed, with End the game here as a second tap", () => {
    const pressed: string[] = [];
    const request = givenRequest("Aragorn", true, (button) => pressed.push(button.testID));
    expect(request.title).toBe("Aragorn gave you their seat");
    expect(request.note).toMatch(/run is yours alone/);
    expect(request.primary?.label).toBe("Continue two-handed");
    expect(request.secondary.map((button) => [button.label, button.arm])).toEqual([["End the game here", true]]);
    request.answer(request.primary!);
    request.answer(request.secondary[0]!);
    expect(pressed).toEqual(["online-given-continue", "online-given-end"]);
  });

  it("offers no Continue while this device is still loading the game, and asks twice before it takes an absent seat", () => {
    const loading = givenRequest("Aragorn", false, () => undefined);
    expect(loading.primary).toBeNull();
    expect(loading.note).toMatch(/still loading/);
    expect(loading.secondary).toHaveLength(1);
    const confirm = takeConfirmRequest("Waiting", "Gimli", () => undefined);
    expect(confirm.note).toBe("Gimli loses the seat at this table. You play both seats on this device.");
    expect(confirm.primary?.testID).toBe("online-take-seat-confirm");
    expect(confirm.secondary.map((button) => button.label)).toEqual(["Cancel"]);
  });

  it("offers an absent seat under the dock's own waiting line, with the days away", () => {
    const request = takeRequest("Waiting for Gimli to choose a defender", "Gimli", 9, () => undefined);
    expect(request.title).toBe("Waiting for Gimli to choose a defender");
    expect(request.note).toBe("Gimli is away for 9 days. If you take the seat, you play both seats on this device.");
    expect(request.primary?.label).toBe("Take the seat");
    expect(request.secondary).toEqual([]);
  });

  it("offers a stopped table's Continue alone only where this device holds a game, and Send report only where the table has a fault", () => {
    const press = () => undefined;
    const whole = stoppedRequest({ world: false, canContinue: true, canReport: true, press });
    expect(whole.title).toBe("The table stopped");
    expect(whole.problem).toBe("The two games no longer agree. You can go on alone from your game, as a two-handed game.");
    expect(whole.primary?.label).toBe("Continue alone");
    expect(whole.secondary.map((button) => button.label)).toEqual(["Send a fault report", "Leave table"]);
    const bare = stoppedRequest({ world: true, canContinue: false, canReport: false, press });
    expect(bare.problem).toBe("The two devices have different card data.");
    expect(bare.primary).toBeNull();
    expect(bare.secondary.map((button) => button.label)).toEqual(["Leave table"]);
  });
});
