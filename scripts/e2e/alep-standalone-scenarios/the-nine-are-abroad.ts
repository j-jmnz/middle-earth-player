// The save fixtures of The Nine are Abroad (alep-standalone-scenarios cycle part 2), written into src/campaign/fixtures/the-nine-are-abroad.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `abroad-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played with the auto-player's card play on and no scenario policy: it never moves the group to the Witch-king, so the first seed loses (every hero destroyed or threat 50).
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-abroad");

export const abroadFixtures = async () => standaloneWonLost(say, "abroad", { campaignId: "alep-standalone-scenarios", scenarioId: "the-nine-are-abroad", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "ABROAD_SEEDS");
