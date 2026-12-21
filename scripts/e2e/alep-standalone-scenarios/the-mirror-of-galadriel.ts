// The save fixtures of The Mirror of Galadriel (alep-standalone-scenarios cycle part 5), written into src/campaign/fixtures/the-mirror-of-galadriel.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `galadriel-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists' policy answers the module choice with the first option of each module (Set 1's Scenario and Villain, the first Wave objectives).
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-galadriel");

export const galadrielFixtures = async () => standaloneWonLost(say, "galadriel", { campaignId: "alep-standalone-scenarios", scenarioId: "the-mirror-of-galadriel", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "GALADRIEL_SEEDS");
