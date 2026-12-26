// The save fixtures of Secrets of the Old Forest (fell-summer cycle part 3), written into src/campaign/fixtures/secrets-of-the-old-forest.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `old-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists' policy takes the first option of each of the scenario's questions: each player adds the first location offered at Setup, and Old Man Willow takes the first ally.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-old");

export const oldFixtures = async () => standaloneWonLost(say, "old", { campaignId: "fell-summer", scenarioId: "secrets-of-the-old-forest", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "OLD_SEEDS");
