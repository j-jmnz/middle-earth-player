// The campaign setup screen a campaign tile on the Campaigns hub opens (docs/design-system.md, Campaign setup): the briefing's frame
// over the campaign's first scene, the seat count, the carry-over of a finished playthrough, and Start.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { FELLOWSHIP_ID } from "../../../campaign/save";
import { RETURN_OF_THE_KING_CAMPAIGN } from "../../../campaign/saga";
import type { ModeCard } from "../../../campaign/xp";
import { BriefingScreen, CampaignBanner, ModePicker } from "../../briefing/parts";
import { ChoiceLine } from "../../briefing/choice-line";
import { DealLayout } from "../../briefing/deal-layout";
import { campaignListQueries } from "../../campaign/list";
import { campaignOf } from "../../data/campaign-data";
import { createSave } from "../../data/campaign-store";
import { useCarryChoices } from "../../campaign/carry-choices";
import { BodyText, Label, PrimaryButton, Section, Segmented } from "../../kit/chrome";
import { useDatabases } from "../../data/databases";
import { goBack } from "../../nav/go-back";
import { RadioTile } from "../../kit/radio-tile";
import { routeCode } from "../../nav/route-code";
import { pathHref } from "../../campaign/scenario-links";
import { SEAT_WORDS, seatCountOf, seatLabel, seatWord } from "../../data/seats";
import { fanMadeShown } from "../../data/fan-made";
import { Text } from "../../../ui/text";
import { useWords } from "../../../ui/words";
import { useSizeClass } from "../../../ui/use-size-class";

export default function CampaignSetup() {
  const router = useRouter();
  const w = useWords();
  const { size } = useSizeClass();
  const wide = size !== "compact";
  const campaignId = routeCode(useLocalSearchParams<{ campaignId: string }>().campaignId);
  const { catalog, user } = useDatabases();
  const [seats, setSeats] = useState<1 | 2>(1);
  // The playthrough whose carry-over this one takes in, or null for a fresh start.
  const [taking, setTaking] = useState<string | null>(null);
  // The Hard/Expert Mode card each briefing offers first, in a campaign with XP (dcce.hard-expert).
  const [mode, setMode] = useState<ModeCard | null>(null);
  // The finished save of the box before this one that this save continues, or null (docs/scenarios/the-two-towers.md, The Two Towers).
  const [continuing, setContinuing] = useState<string | null>(null);
  const { carry, continues } = useCarryChoices(catalog, user, campaignId);
  // Set by the first press, so a second tap before the screen is replaced cannot make another save.
  const started = useRef(false);

  const data = campaignId ? campaignOf(campaignId) : null;
  // The Fan-made side is read only where the app offers fan-made content (fanMadeShown).
  const row = [...campaignListQueries(catalog).campaigns.all(), ...(fanMadeShown() ? campaignListQueries(catalog, "Fan-made").campaigns.all() : [])].find((campaign) => campaign.id === campaignId);
  const frame = { testID: "campaign-setup", backLabel: w.tabCampaigns, backTestID: "campaign-setup-back", barTestID: "start-bar", onBack: () => goBack(router, "/") } as const;
  if (!data || !row?.playable) {
    return (
      <BriefingScreen {...frame} scenarioId={null} banner={null}>
        <BodyText tone="muted" className="mt-4">
          {w.setupNotPlayable}
        </BodyText>
      </BriefingScreen>
    );
  }

  const id = data.id;
  const hasXp = data.xp === true;
  const name = row.name;
  const count = data.scenarios.length;
  const words = w.unitScenario({ count });
  const taken = carry.find((choice) => choice.saveId === taking) ?? null;
  const continued = continues.find((choice) => choice.saveId === continuing) ?? null;
  // A continued save takes the finished save's seat count: its log is per seat, and the count is chosen once.
  const seatsNow = continued ? continued.seatCount : seats;
  // The Fellowship's testIDs are the ones the showcase flows use (`seats-1`, `start-fellowship`); every other campaign is `seats-<id>-<n>` and `start-<id>`.
  const fellowship = id === FELLOWSHIP_ID;
  const seatId = (n: 1 | 2) => (fellowship ? `seats-${n}` : `seats-${id}-${n}`);

  function start(): void {
    if (started.current) return;
    started.current = true;
    const save = createSave(user, id, seatsNow, { carried: taken?.cards ?? [], carriedFrom: taken?.saveId ?? null, modeDefault: hasXp ? mode : null, continued: continued?.from ?? null });
    router.replace(pathHref(save.id));
  }

  const players = continued ? (
    <Text testID="continue-seats" className="text-body text-muted">{w.setupContinueSeats({ seats: seatLabel(continued.seatCount, w) })}</Text>
  ) : (
    <Segmented
      options={SEAT_WORDS}
      value={seatWord(seats)}
      onChange={(next) => setSeats(seatCountOf(next))}
      testIDPrefix="seats"
      testIDs={{ "True solo": seatId(1), "Two-handed": seatId(2) }}
      words={{ "True solo": w.seatSolo, "Two-handed": w.seatTwo }}
      labels={{ "True solo": w.setupSeatLabel({ seats: w.seatSolo, name }), "Two-handed": w.setupSeatLabel({ seats: w.seatTwo, name }) }}
      accessibilityLabel={w.setupPlayersLabel({ name })}
      stretch={!wide}
    />
  );

  return (
    <BriefingScreen
      {...frame}
      scenarioId={data.scenarios[0] ?? null}
      campaignSetup={{ id, scenarios: data.scenarios, campaignCards: data.campaignCards }}
      banner={<CampaignBanner eyebrow={w.setupEyebrow({ scenarios: words })} name={name} />}
      bar={
        <DealLayout
          notes={
            <Label tone="muted" className={size === "expanded" ? "" : "text-center"}>
              {w.setupLock}
            </Label>
          }
          action={<PrimaryButton label={w.setupStart} accessibilityLabel={w.setupStartLabel({ name, scenarios: words, seats: seatLabel(seatsNow, w) })} testID={fellowship ? "start-fellowship" : `start-${id}`} onPress={start} />}
        />
      }
    >
      {continues.length > 0 ? (
        <View className="gap-2" testID="continue-saga">
          <Section title={w.setupContinueTitle} className="mt-4" />
          <Text className="text-label text-muted">{id === RETURN_OF_THE_KING_CAMPAIGN ? w.setupContinueRotk : w.setupContinueNote}</Text>
          <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel={w.setupContinueGroup({ name })}>
            <RadioTile selected={continuing == null} testID="continue-none" label={w.setupContinueNewLabel({ name })} onPress={() => setContinuing(null)} className="min-h-touch justify-center rounded-item px-4 py-2">
              <Text className={continuing == null ? "text-body font-semibold text-bone" : "text-body text-muted"}>{w.setupContinueNew}</Text>
              <Text className="text-label text-muted">{w.setupContinueNewNote}</Text>
            </RadioTile>
            {continues.map((choice) => {
              const selected = continuing === choice.saveId;
              return (
                <RadioTile
                  key={choice.saveId}
                  selected={selected}
                  testID={`continue-${choice.saveId}`}
                  label={w.setupChoiceLabel({ label: choice.label, source: choice.source, words: choice.words })}
                  onPress={() => setContinuing(choice.saveId)}
                  className="min-h-touch justify-center rounded-item px-4 py-2"
                >
                  <Text className={selected ? "text-body font-semibold text-bone" : "text-body text-muted"}>{choice.label}</Text>
                  <Text className="text-label text-faint">{choice.source}</Text>
                  <Text className="text-label text-muted">{choice.words}</Text>
                </RadioTile>
              );
            })}
          </View>
        </View>
      ) : null}
      {wide ? (
        <ChoiceLine title={<Section title={w.setupPlayers} />} control={players} />
      ) : (
        <>
          <Section title={w.setupPlayers} className="mt-4" />
          {players}
        </>
      )}
      {hasXp ? <ModePicker mode={mode} onMode={setMode} testIDPrefix={`mode-${id}`} campaignName={name} setup /> : null}
      {carry.length > 0 ? (
        <View className="gap-2" testID="carry-over">
          <Section title={w.setupCarryTitle} className="mt-4" />
          <Text className="text-label text-muted">{w.setupCarryNote}</Text>
          <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel={w.setupCarryGroup({ name })}>
            <RadioTile selected={taking == null} testID="carry-none" label={w.setupCarryNoneLabel({ name })} onPress={() => setTaking(null)} className="min-h-touch justify-center rounded-item px-4 py-2">
              <Text className={taking == null ? "text-body font-semibold text-bone" : "text-body text-muted"}>{w.setupCarryNone}</Text>
            </RadioTile>
            {carry.map((choice) => {
              const selected = taking === choice.saveId;
              return (
                <RadioTile
                  key={choice.saveId}
                  selected={selected}
                  testID={`carry-${choice.saveId}`}
                  label={w.setupChoiceLabel({ label: choice.label, source: choice.source, words: choice.words })}
                  onPress={() => setTaking(choice.saveId)}
                  className="min-h-touch justify-center rounded-item px-4 py-2"
                >
                  <Text className={selected ? "text-body font-semibold text-bone" : "text-body text-muted"}>{choice.label}</Text>
                  <Text className="text-label text-faint">{choice.source}</Text>
                  <Text className="text-label text-muted">{choice.words}</Text>
                </RadioTile>
              );
            })}
          </View>
        </View>
      ) : null}
    </BriefingScreen>
  );
}
