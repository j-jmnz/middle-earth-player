// The save fixtures of The Gap of Rohan (oaths-of-the-rohirrim cycle part 6), written into src/campaign/fixtures/the-gap-of-rohan.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `rohan-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists' policy answers every question of the scenario (the auto-player's answers); the first seed loses with no seat remaining, as real heroes do against this scenario's attacks.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-rohan");

export const rohanFixtures = async () => standaloneWonLost(say, "rohan", { campaignId: "oaths-of-the-rohirrim", scenarioId: "the-gap-of-rohan", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "ROHAN_SEEDS");
