// The save fixtures of Strange News in Bree (fell-summer cycle part 4), written into src/campaign/fixtures/strange-news-in-bree.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `bree-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played by the auto-player: it takes the first option of each of the scenario's questions and travels when it can.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-bree");

export const breeFixtures = async () => standaloneWonLost(say, "bree", { campaignId: "fell-summer", scenarioId: "strange-news-in-bree", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "BREE_SEEDS");
