// The room server's shell tests, which run in workerd (docs/development.md, The room server on Cloudflare): `pnpm rooms test`. The pure room's tests run in Node with the rest of the suite (vitest.config.mts, rooms/*.test.ts).
// The plugin starts the Worker of rooms/wrangler.toml in the Workers runtime; its DESK binding is replaced by a stand-in for the account server's RoomDesk (rooms/workerd/desk-stub.mjs).
import path from "node:path";
import { fileURLToPath } from "node:url";

import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: path.join(here, "..", "wrangler.toml") },
      miniflare: {
        workers: [{ name: "accounts-stub", modules: true, scriptPath: path.join(here, "desk-stub.mjs"), compatibilityDate: "2025-09-01" }],
        serviceBindings: { DESK: { name: "accounts-stub", entrypoint: "RoomDesk" } },
        bindings: { ALLOWED_ORIGINS: "https://app.example,app://middle-earth-player" },
      },
    }),
  ],
  test: {
    include: ["rooms/workerd/**/*.spec.ts"],
    root: path.join(here, "..", ".."),
  },
});
