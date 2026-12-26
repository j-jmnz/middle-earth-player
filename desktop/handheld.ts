// Whether the app runs on a handheld PC (docs/architecture.md, Desktop, Preload): a small touch screen with a gamepad built in and no keyboard. The page starts such a machine at a larger interface size
// (src/screens/settings/default-scale.ts) and says how its keyboard opens (src/ui/web/gamepad/field-hint.ts), and the window opens in full screen in Steam's Gaming Mode. Pure: desktop/machine.ts reads
// the machine and this decides, so a test reads every branch.

/** The machine as its firmware names it; an empty string where the system does not say. */
export type Machine = { vendor: string; product: string; version: string; board: string };
export const NO_MACHINE: Machine = { vendor: "", product: "", version: "", board: "" };

/** "steam": Steam is the shell and its keyboard writes (a Steam Deck, or a handheld with SteamOS or Bazzite); "windows": a handheld with Windows; "none": any other computer. */
export type Handheld = "steam" | "windows" | "none";

type Env = Readonly<Record<string, string | undefined>>;

// The names the Linux kernel matches these machines by: the Steam Deck and the Legion Go in drivers/gpu/drm/drm_panel_orientation_quirks.c and drivers/platform/x86/lenovo/wmi-gamezone.c, the ROG Ally
// boards (RC71, RC72, RC73XA) in drivers/platform/x86/asus-armoury.h. The Claw's is the name MSI sells it by; the kernel has no entry for it.
const NAMES: readonly ((machine: Machine) => boolean)[] = [
  ({ vendor, product }) => /^Valve/i.test(vendor) && /^(Jupiter|Galileo)$/.test(product),
  ({ vendor, version }) => /^LENOVO/i.test(vendor) && /^Legion Go\b/.test(version),
  ({ vendor, board }) => /^ASUS/i.test(vendor) && /^RC7\d/.test(board),
  ({ vendor, product }) => /^Micro-Star/i.test(vendor) && /^Claw\b/.test(product),
];

/** Which handheld this is. On Linux Steam's `SteamDeck=1`, which it gives every program it starts on a Deck, counts too. A Mac is none. */
export function handheldOf(platform: string, env: Env, machine: Machine): Handheld {
  const named = NAMES.some((matches) => matches(machine));
  if (platform === "linux") return named || env["SteamDeck"] === "1" ? "steam" : "none";
  return platform === "win32" && named ? "windows" : "none";
}

/** Whether Steam started the app from its Gaming Mode on Linux, where there is no window frame and no desktop to go back to. `SteamGamepadUI=1` is not set in Desktop Mode. */
export function gamingMode(platform: string, env: Env): boolean {
  return platform === "linux" && env["SteamGamepadUI"] === "1";
}

const BIOS_FIELDS: Readonly<Record<string, keyof Machine>> = { SystemManufacturer: "vendor", SystemProductName: "product", SystemVersion: "version", BaseBoardProduct: "board" };

/** The machine from what `reg query` prints for the BIOS key on Windows: a line per value, its name, REG_SZ and the text. */
export function machineOfRegistry(printed: string): Machine {
  const machine = { ...NO_MACHINE };
  for (const line of printed.split(/\r?\n/)) {
    const found = /^\s*(\w+)\s+REG_SZ\s+(.*?)\s*$/.exec(line);
    const field = found?.[1] === undefined ? undefined : BIOS_FIELDS[found[1]];
    if (field !== undefined) machine[field] = found?.[2] ?? "";
  }
  return machine;
}
