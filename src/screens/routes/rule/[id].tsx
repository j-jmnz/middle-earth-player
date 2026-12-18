import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";

import { BodyText, NavBar, Screen, ScreenScroll, ScreenTitle } from "../../kit/chrome";
import { goBack } from "../../nav/go-back";
import { RuleBody } from "../../rules/detail";
import { routeCode } from "../../nav/route-code";
import { glossaryEntry } from "../../rules/glossary";
import { useWords } from "../../../ui/words";

// One rule span as its book prints it, with the rules it sends the reader on to (RuleBody); a readable column outside compact.
export default function Rule() {
  const router = useRouter();
  const w = useWords();
  const params = useLocalSearchParams<{ id: string }>();
  const id = routeCode(params.id);
  const entry = id ? glossaryEntry(id) : null;
  const back = <NavBar backLabel={w.tabRules} backTestID="rule-back" onBack={() => goBack(router, "/rules")} />;

  if (!entry) {
    return (
      <Screen scene="calm" testID="rule">
        {back}
        <View className="pt-2">
          <ScreenTitle size="title">{w.ruRule}</ScreenTitle>
        </View>
        <BodyText tone="muted" className="mt-4">{id ? w.ruMissingId({ id }) : w.ruMissing}</BodyText>
      </Screen>
    );
  }

  return (
    <Screen scene="calm" testID="rule">
      {back}
      <ScreenScroll top={8} max="readable">
        <RuleBody entry={entry} onSeeAlso={(target) => router.push({ pathname: "/rule/[id]", params: { id: target } })} />
      </ScreenScroll>
    </Screen>
  );
}
