// The contact address warning (contact.ts): it names a problem while online play is on and the address is the placeholder, and nothing else.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { addressIn, contactProblem, onlineLiveIn, PLACEHOLDER_ADDRESS } from "./contact.ts";

const ROOT = path.join(import.meta.dirname, "..", "..");
const on = "export const ONLINE_PLAY_LIVE = true;\n";
const off = "export const ONLINE_PLAY_LIVE = false;\n";
const address = (value: string): string => `export const CONTACT_ADDRESS = "${value}";\n`;

describe("contactProblem", () => {
  it("names a problem while online play is on and the address is the placeholder, with the file and the duties doc", () => {
    const problem = contactProblem(on, address(PLACEHOLDER_ADDRESS));
    expect(problem).toContain("src/screens/account/contact.ts");
    expect(problem).toContain("docs/online-chat-duties.md");
  });

  it("names a problem for an empty value, a value that is no address and a constant it cannot read", () => {
    for (const bad of ["", "write to us", "name@invalid"]) expect(contactProblem(on, address(bad)), bad).not.toBeNull();
    expect(contactProblem(on, "export const CONTACT_ADDRESS = process.env.X;\n")).not.toBeNull();
  });

  it("names none for a real address, and for any address while online play is off", () => {
    expect(contactProblem(on, address("owner@ringsplayer.app"))).toBeNull();
    expect(contactProblem(off, address(PLACEHOLDER_ADDRESS))).toBeNull();
  });
});

describe("the sources it reads", () => {
  it("are plain constants in the committed files: the switch reads as true and the contact file holds an address that parses", () => {
    const host = readFileSync(path.join(ROOT, "src/screens/account/host.ts"), "utf8");
    const contact = readFileSync(path.join(ROOT, "src/screens/account/contact.ts"), "utf8");
    expect(onlineLiveIn(host)).toBe(true);
    expect(addressIn(contact)).not.toBeNull();
  });
});
