// The scenario's own cards on the briefing, where the decks are picked and Deal waits (user request, 2026-11-01): the campaign card (its
// Setup side, rr.campaign-cards) and the quest cards. Each row opens the cards large in the list preview. Stage 1 opens at once; the later
// stages hold spoilers, so their row asks first, in place, before it shows every stage. The encounter sets are the briefing's own list (parts.tsx,
// EncounterDetails).
import { printedName, useShownName } from "../../play/cards/spanish/card-names";
import { useState } from "react";
import { View } from "react-native";

import { useWords } from "../../ui/words";
import { ListRow, Section } from "../kit/chrome";
import { SpoilerAsk } from "../kit/spoiler-ask";
import type { CardSide } from "../pool/list-preview";
import { CardThumb } from "./card-thumb";
import { useCardFacts } from "./card-rows";
import { questSides } from "./scenario-sides";

export function ScenarioCards({ campaignCard, stages, onOpen }: { campaignCard?: string; stages: readonly string[]; onOpen: (sides: readonly CardSide[]) => void }) {
  const w = useWords();
  // The spoiler warning under All quest cards, until the player shows them or says not now.
  const [warning, setWarning] = useState(false);
  const campaign = useCardFacts(campaignCard);
  const first = stages[0];
  const firstRow = useCardFacts(first);
  const later = stages.length > 1;
  const shown = useShownName();
  const campaignName = campaign && campaignCard ? shown(campaignCard, campaign.name) : "";
  const firstName = firstRow && first ? shown(first, firstRow.name) : "";
  return (
    <View testID="briefing-scenario-cards">
      {campaign && campaignCard ? (
        <View testID="briefing-campaign-card" className="mt-5">
          <Section title={w.cardsCampaignCard} />
          <ListRow testID="briefing-campaign-card-open" label={campaignName} labelProps={printedName(campaignName, campaign.name)} detail={w.cardsSetupTap} leading={<CardThumb code={campaignCard} imagesrc={campaign.imagesrc} />} onPress={() => onOpen([{ code: campaignCard, side: "A" }])} />
        </View>
      ) : null}
      {firstRow && first ? (
        <View testID="briefing-quest-cards" className="mt-5">
          <Section title={w.cardsQuestCards} />
          <ListRow testID="briefing-quest-first" label={firstName} labelProps={printedName(firstName, firstRow.name)} detail={w.cardsStageOne} leading={<CardThumb code={first} imagesrc={firstRow.imagesrc} />} onPress={() => onOpen(questSides([first]))} />
          {later ? (
            <ListRow
              testID="briefing-quest-all"
              label={w.cardsAllQuest}
              detail={w.cardsStagesSpoilers({ count: stages.length })}
              onPress={() => setWarning(true)}
            />
          ) : null}
          {later && warning ? (
            <SpoilerAsk
              testID="briefing-quest-spoiler"
              text={w.cardsQuestSpoiler}
              showLabel={w.cardsShowAllStages}
              onShow={() => {
                setWarning(false);
                onOpen(questSides(stages));
              }}
              onCancel={() => setWarning(false)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
