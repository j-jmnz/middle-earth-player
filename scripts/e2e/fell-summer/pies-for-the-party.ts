// The save fixtures of Pies for the Party (fell-summer cycle part 1), written into src/campaign/fixtures/pies-for-the-party.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `party-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists' policy takes the first option of each of the scenario's questions and leaves the Rascals to the first defender the engine lists.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-party");

export const partyFixtures = async () => standaloneWonLost(say, "party", { campaignId: "fell-summer", scenarioId: "pies-for-the-party", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "PARTY_SEEDS");
