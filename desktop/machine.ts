// Reads the machine's own names for desktop/handheld.ts: the DMI files on Linux, the BIOS key of the registry on Windows. Every failure is an unnamed machine, which is no handheld.
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { machineOfRegistry, NO_MACHINE, type Machine } from "./handheld.ts";

const DMI = "/sys/class/dmi/id";
const BIOS_KEY = "HKLM\\HARDWARE\\DESCRIPTION\\System\\BIOS";
// The window waits for the answer, so a registry that does not answer is given up.
const TIMEOUT_MS = 1500;

async function dmi(name: string): Promise<string> {
  try {
    return (await readFile(path.join(DMI, name), "utf8")).trim();
  } catch {
    return "";
  }
}

function registry(): Promise<Machine> {
  // By its full path, so a `reg` elsewhere on the PATH never runs.
  const reg = path.join(process.env["SystemRoot"] ?? "C:\\Windows", "System32", "reg.exe");
  return new Promise((resolve) => {
    execFile(reg, ["query", BIOS_KEY], { timeout: TIMEOUT_MS, windowsHide: true }, (error, stdout) => resolve(error ? NO_MACHINE : machineOfRegistry(stdout)));
  });
}

export async function readMachine(platform: string): Promise<Machine> {
  if (platform === "win32") return registry();
  if (platform !== "linux") return NO_MACHINE;
  const [vendor, product, version, board] = await Promise.all([dmi("sys_vendor"), dmi("product_name"), dmi("product_version"), dmi("board_name")]);
  return { vendor, product, version, board };
}
