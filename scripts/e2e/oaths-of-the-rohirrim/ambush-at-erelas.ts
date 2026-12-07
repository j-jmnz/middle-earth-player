// The save fixtures of Ambush at Erelas (oaths-of-the-rohirrim cycle part 1), written into src/campaign/fixtures/ambush-at-erelas.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `erelas-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists' policy answers the scenario's questions: the Setup's searches and every other choice take their first option, and the policy plays and uses every card it can.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-erelas");

// The scenario needs no answers of its own in place of that policy: the policy loses a game of it whatever it answers.
export const erelasFixtures = async () => standaloneWonLost(say, "erelas", { campaignId: "oaths-of-the-rohirrim", scenarioId: "ambush-at-erelas", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "ERELAS_SEEDS");
