// The save fixtures of Sundown on the Shire (fell-summer cycle part 2), written into src/campaign/fixtures/sundown-on-the-shire.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `sundown-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists' policy takes the first option of each of the scenario's questions: the players leave After Breakfast, and Sunset raises threat.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-sundown");

export const sundownFixtures = async () => standaloneWonLost(say, "sundown", { campaignId: "fell-summer", scenarioId: "sundown-on-the-shire", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "SUNDOWN_SEEDS");
