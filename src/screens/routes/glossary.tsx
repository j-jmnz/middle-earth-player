import { useRouter } from "expo-router";

import { NavBar } from "../kit/chrome";
import { goBack } from "../nav/go-back";
import { RulesView } from "../rules/view";
import { useWords } from "../../ui/words";

// The glossary the table's Rules opens over the game: Back returns to the table where it was.
export default function Glossary() {
  const router = useRouter();
  const w = useWords();
  return <RulesView testID="glossary" books={false} header={<NavBar backLabel={w.plBack} backTestID="glossary-back" onBack={() => goBack(router, "/rules")} />} />;
}
