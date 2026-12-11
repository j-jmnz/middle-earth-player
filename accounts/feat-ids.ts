// The feat ids the server accepts in `POST /feats` (docs/architecture.md, Accounts): the ids of `FEATS` (src/campaign/feats/catalogue.ts), which this Worker may not import. The data build writes
// them into share-ids.generated.ts and `scripts/accounts/feat-ids.test.ts` fails when the two differ. A feat of a newer app that is not here is left out of the request's answer until the Worker is deployed.
import { FEAT_FORMS } from "./share-ids.generated.ts";

export const FEAT_IDS: ReadonlySet<string> = new Set(Object.keys(FEAT_FORMS));
