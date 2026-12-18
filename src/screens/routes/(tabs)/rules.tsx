import { HubHeader } from "../../kit/chrome";
import { RulesView } from "../../rules/view";
import { useWords } from "../../../ui/words";

// The rules a player reaches for mid-game: the books in the reader, and every rule span searchable by name.
export default function Rules() {
  const w = useWords();
  return <RulesView testID="rules" books header={<HubHeader title={w.tabRules} />} />;
}
