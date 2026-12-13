// The save fixtures of The Scouring of the Shire (alep-standalone-scenarios cycle part 1), written into src/campaign/fixtures/the-scouring-of-the-shire.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `shire-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played with the auto-player's card play on and no scenario policy: the auto-player never uses Three-farthing Stone or Gríma's Choice, so the first seed loses on threat.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-shire");

export const shireFixtures = async () => standaloneWonLost(say, "shire", { campaignId: "alep-standalone-scenarios", scenarioId: "the-scouring-of-the-shire", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "SHIRE_SEEDS");
