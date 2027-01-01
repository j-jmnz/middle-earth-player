import { deflateRawSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { readZip, zipEntries } from "./zip.ts";

const u16 = (value: number) => [value & 255, (value >> 8) & 255];
const u32 = (value: number) => [...u16(value & 0xffff), ...u16(value >>> 16)];

/** A zip of the given entries (a name ending in `/` is a folder), the first stored and the others deflated. */
function makeZip(entries: [string, Uint8Array][]): Uint8Array {
  const local: number[] = [];
  const central: number[] = [];
  entries.forEach(([name, body], index) => {
    const method = index === 0 || name.endsWith("/") ? 0 : 8;
    const data = method === 0 ? body : new Uint8Array(deflateRawSync(body));
    const nameBytes = [...new TextEncoder().encode(name)];
    central.push(...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(method), ...u32(0), ...u32(0), ...u32(data.length), ...u32(body.length), ...u16(nameBytes.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(local.length), ...nameBytes);
    local.push(...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(method), ...u32(0), ...u32(0), ...u32(data.length), ...u32(body.length), ...u16(nameBytes.length), ...u16(0), ...nameBytes, ...data);
  });
  return Uint8Array.from([...local, ...central, ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(entries.length), ...u16(entries.length), ...u32(central.length), ...u32(local.length), ...u16(0)]);
}

describe("reading a zip", () => {
  it("returns each file by its path, stored or deflated, and leaves folders out", () => {
    const text = (value: string) => new TextEncoder().encode(value);
    const files = readZip(makeZip([["model/a.onnx", text("stored graph")], ["model/", new Uint8Array()], ["model/b.data", text("deflated weights ".repeat(50))]]));
    expect([...files.keys()]).toEqual(["model/a.onnx", "model/b.data"]);
    expect(new TextDecoder().decode(files.get("model/a.onnx"))).toBe("stored graph");
    expect(new TextDecoder().decode(files.get("model/b.data"))).toBe("deflated weights ".repeat(50));
  });

  it("refuses bytes that are no zip", () => {
    expect(() => readZip(new Uint8Array(40))).toThrow("not a zip");
  });

  const text = (value: string) => new TextEncoder().encode(value);

  it("unpacks an entry only when it is asked for, and never past the limit, whatever its directory claims", () => {
    const zip = makeZip([["a.png", text("a".repeat(20))], ["b.png", text("b".repeat(4000))]]);
    const entries = zipEntries(zip, 100);
    expect(new TextDecoder().decode(entries[0]!.read())).toBe("a".repeat(20));
    expect(() => entries[1]!.read()).toThrow(/b.png is 4000 bytes, over the limit of 100/);
    // A directory that claims less than the data inflates to.
    const lying = Uint8Array.from(zip);
    const view = new DataView(lying.buffer);
    let at = view.getUint32(lying.length - 22 + 16, true);
    at += 46 + view.getUint16(at + 28, true);
    view.setUint32(at + 24, 50, true);
    expect(() => zipEntries(lying, 100)[1]!.read()).toThrow();
  });

  it("refuses two entries of one name, and an encrypted entry with its reason", () => {
    expect(() => zipEntries(makeZip([["a.png", text("1")], ["a.png", text("2")]]))).toThrow(/two entries named a.png/);
    const zip = makeZip([["a.png", text("1")]]);
    const view = new DataView(zip.buffer);
    view.setUint16(view.getUint32(zip.length - 22 + 16, true) + 8, 1, true);
    expect(() => zipEntries(zip)[0]!.read()).toThrow(/a.png is encrypted/);
  });
});
