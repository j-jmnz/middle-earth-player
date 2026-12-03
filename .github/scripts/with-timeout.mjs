// Runs a command and stops it, with its children, when it takes longer than the limit: `node with-timeout.mjs <minutes> <command> [args...]`. A composite action's step cannot take
// `timeout-minutes`, and `timeout` is not on a macOS or a Windows runner; Node is on all three before any install (docs/releasing.md, Jobs). Exits with the command's code, or 124 when it was stopped.
// A command is run through the shell on Windows (pnpm is a `.cmd` there) and directly elsewhere, in a group of its own so the stop reaches a postinstall's children too.
import { spawn, spawnSync } from "node:child_process";

const [minutes, ...command] = process.argv.slice(2);
const limit = Number(minutes);
if (!(limit > 0) || command.length === 0) {
  console.error("usage: node with-timeout.mjs <minutes> <command> [args...]");
  process.exit(2);
}

const windows = process.platform === "win32";
const child = windows ? spawn(command.join(" "), { stdio: "inherit", shell: true }) : spawn(command[0], command.slice(1), { stdio: "inherit", detached: true });

let stopped = false;
const timer = setTimeout(() => {
  stopped = true;
  console.error(`::error::\`${command.join(" ")}\` ran longer than ${minutes} minutes and was stopped; run the job again`);
  if (windows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
  else process.kill(-child.pid, "SIGKILL");
  // The children's pipes can keep the exit event away; the exit code is already known.
  setTimeout(() => process.exit(124), 5000).unref();
}, limit * 60_000);

child.on("error", (error) => {
  clearTimeout(timer);
  console.error(error.message);
  process.exit(127);
});
child.on("exit", (code, signal) => {
  clearTimeout(timer);
  process.exit(stopped ? 124 : (code ?? (signal ? 128 : 1)));
});
