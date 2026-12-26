// The save fixtures of Fangs in the Dark (fell-summer cycle part 5), written into src/campaign/fixtures/fangs-in-the-dark.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `fangs-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played by the auto-player: it takes the first option of each of the scenario's questions and travels when it can.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-fangs");

export const fangsFixtures = async () => standaloneWonLost(say, "fangs", { campaignId: "fell-summer", scenarioId: "fangs-in-the-dark", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "FANGS_SEEDS");
