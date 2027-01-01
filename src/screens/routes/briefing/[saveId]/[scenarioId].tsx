import { useLocalSearchParams, useRouter } from "expo-router";
import { useShownName } from "../../../../play/cards/spanish/card-names";
import { useMemo, useState } from "react";
import { View } from "react-native";

import { dealtCodes } from "../../../groups/scenario-sets";
import { briefing, scenarioFacts, storedSeat, type BriefingInput, type BriefingSeat } from "../../../../campaign/briefing";
import { fallenVersions } from "../../../../campaign/heroes/hero-titles";
import { swappedHeroes, withoutSwap } from "../../../../campaign/heroes/hero-swaps";
import { MASTER_BURGLAR, masterBurglarHeroes } from "../../../../campaign/loadout";
import { deal } from "../../../../campaign/session";
import { isNightmarePlayable, isPlayable } from "../../../../campaign/playable";
import { printedScenarioName } from "../../../../campaign/printed-name";
import { logCodes, loadWorld } from "../../../../campaign/world";
import { xpUnspentOf, type ModeCard } from "../../../../campaign/xp";
import type { Difficulty } from "../../../../catalog/scenario-data";
import { EFFECTS } from "../../../../effects";
import { useWords, wordsNow, type Words } from "../../../../ui/words";
import { BodyText, Label, Section, TextButton } from "../../../kit/chrome";
import { bookletParams, campaignOf, scenarioOf } from "../../../data/campaign-data";
import { goBack } from "../../../nav/go-back";
import { writeDealt } from "../../../data/campaign-store";
import { useDatabases } from "../../../data/databases";
import { fanMadeShown } from "../../../data/fan-made";
import { recordUnclosedRun } from "../../../session/table-session";
import { dealSeed } from "../../../nav/e2e";
import { needWords } from "../../../briefing/words";
import { NeedChoices } from "../../../briefing/need-choices";
import { BriefingScreen, DealBar, DifficultyPicker, EncounterDetails, expand, ModePicker, ScenarioBanner } from "../../../briefing/parts";
import { useBriefingDecks } from "../../../briefing/briefing-decks";
import { SeatPicker } from "../../../briefing/seat-picker";
import { burglarChoice, keptBurglar } from "../../../briefing/seat-state";
import { PoolBoons } from "../../../briefing/pool-boons";
import { seatMinimum, useCasualDecks } from "../../../deck/minimum";
import { useStartingResources } from "../../../briefing/starting-resources";
import { heroFace } from "../../../art/hero-tile";
import { routeCode } from "../../../nav/route-code";
import { useSave } from "../../../data/use-save";
import { RingLoader } from "../../../kit/ring-loader";

// Runs a deal and returns what went wrong, or null. The try/catch lives here because the React Compiler cannot compile one in a component.
// The seat's Master Burglar entry: the picked hero while the seat still plays it (a hero swap can take it out of the seat).
function burglarOf(hero: string | null | undefined, heroes: readonly string[]): { masterBurglar?: string } {
  const kept = keptBurglar(hero, heroes);
  return kept == null ? {} : { masterBurglar: kept };
}

function attempt(run: () => string | null): string | null {
  try {
    return run();
  } catch (error: unknown) {
    return error instanceof Error ? error.message : wordsNow().briefingDealFailed;
  }
}

// The hero list's address for a seat (hero-swap/[saveId].tsx): `out` the fallen hero, absent for a trade; `briefing` the scenario Back returns to; `free` when its campaign card waives the penalty.
function heroSwapHref(saveId: string, briefing: string, seat: number, party: readonly string[], others: readonly string[], out: string | null, free: boolean) {
  return { pathname: "/hero-swap/[saveId]" as const, params: { saveId, scenarioId: briefing, seat: String(seat), party: party.join(","), others: others.join(","), ...(out ? { out } : {}), ...(free ? { free: "1" } : {}) } };
}

type Made = { seat: number; option: string; label: string };

// What a scenario the app cannot deal yet says in place of its briefing.
function comingSoonLine(scenarioId: string, w: Words): string {
  const scenario = scenarioOf(scenarioId);
  return w.briefingSoon({ name: scenario ? printedScenarioName(scenario.name) : w.briefingThisScenario });
}

export default function Briefing() {
  const router = useRouter();
  const w = useWords();
  const shownName = useShownName();
  const params = useLocalSearchParams<{ saveId: string; scenarioId: string }>();
  const saveId = routeCode(params.saveId);
  const scenarioId = routeCode(params.scenarioId);
  const briefingId = params.scenarioId ?? "";
  const { catalog, user } = useDatabases();
  const { save, loaded, update } = useSave(saveId ?? undefined);

  const [difficulty, setDifficulty] = useState<Difficulty>("Normal");
  // The house rule's number (starting-resources.ts): a change of difficulty puts it back to the printed one.
  const resources = useStartingResources(difficulty, null);
  const startingResources = resources.dealt;
  function changeDifficulty(next: Difficulty): void {
    setDifficulty(next);
    resources.reset();
  }
  const [picked, setPicked] = useState<readonly (string | null)[]>([null, null]);
  // The hero each seat attaches Master Burglar to when the player states the win it needs (503071:A:2); null for none.
  const [burglar, setBurglar] = useState<readonly (string | null)[]>([null, null]);
  const [ringBearer, setRingBearer] = useState<string | null>(null);
  // The answers to the campaign card's Setup choices, in the order they were asked, each with its seat and what it is called (the line the
  // seat keeps, with Change). The checklist reads the options alone.
  const [made, setMade] = useState<readonly Made[]>([]);
  const choices = useMemo(() => made.map((answer) => answer.option), [made]);
  // The pool's boons the players leave out of their decks this scenario (src/campaign/pool-cards/boon-choices.ts keys).
  const [leftOut, setLeftOut] = useState<readonly string[]>([]);
  // The hero swaps the save keeps (src/campaign/heroes/hero-swaps.ts): the heroes each seat plays in place of one its deck holds. The +1 penalty is
  // accepted for one set of swaps, so a swap made or taken back after it asks again.
  const swaps = useMemo(() => save?.log.heroSwaps ?? [], [save]);
  // The seats whose heroes the log lists: only they may trade one (the first scenario records them).
  const logged = useMemo(() => (save ? save.log.heroesBySeat.map((heroes) => heroes.length > 0) : []), [save]);
  const swapKey = swaps.map((swap) => `${swap.seat}:${swap.out}:${swap.in}`).join("|");
  const [acceptedFor, setAcceptedFor] = useState<string | null>(null);
  const accepted = acceptedFor === swapKey;
  const [dealError, setDealError] = useState<string | null>(null);
  // The Hard/Expert Mode card (a campaign with XP, dcce.hard-expert): until the players change it, the one the campaign setup offered.
  const [pickedMode, setPickedMode] = useState<ModeCard | null | undefined>(undefined);

  const campaign = save ? campaignOf(save.campaignId) : null;
  const modeCard: ModeCard | null = campaign?.xp ? (pickedMode === undefined ? (save?.log.modeDefault ?? null) : pickedMode) : null;
  const scenario = scenarioId ? scenarioOf(scenarioId) : null;
  const nightmare = scenarioId != null && isNightmarePlayable(scenarioId);
  // A scenario the app cannot deal yet opens no briefing, whoever types its address (user decision, 2026-11-01).
  const soon = scenarioId != null && !isPlayable(scenarioId) ? comingSoonLine(scenarioId, w) : null;
  const briefingDecks = useBriefingDecks(campaign?.saga ?? false, swaps.map((swap) => swap.in));
  const { savedDecks, candidates } = briefingDecks;

  const seatCount = save?.seatCount ?? 1;
  const casual = useCasualDecks();
  const seats: BriefingSeat[] = useMemo(
    () =>
      Array.from({ length: seatCount }, (_, index) => {
        const deck = savedDecks.find((item) => item.id === picked[index]);
        // The side deck goes with every new deal, empty or not (BriefingSeat).
        return { deckId: deck?.id ?? null, heroes: swappedHeroes(deck?.heroes ?? [], swaps, index), deck: expand(deck?.cards), side: expand(deck?.side), ...seatMinimum(deck, casual), ...burglarOf(burglar[index], swappedHeroes(deck?.heroes ?? [], swaps, index)) };
      }),
    [seatCount, savedDecks, picked, swaps, casual, burglar],
  );

  // The world is built from the scenario and these codes (the log's cards, the Ring-bearers, every saved deck's heroes, the picked decks'
  // cards), as one string: a deck list read again on focus, or a pick of the same cards, keeps the world instead of loading it again.
  const hasSave = save != null;
  const codeKey = hasSave ? [...new Set([...logCodes(save.log), ...candidates.map((card) => card.code), ...savedDecks.flatMap((deck) => deck.heroes), ...seats.flatMap((seat) => [...seat.heroes, ...seat.deck, ...(seat.side ?? []), ...(seat.masterBurglar ? [MASTER_BURGLAR] : [])])])].sort().join("\0") : "";
  const world = useMemo(() => {
    if (!hasSave || !campaign || !scenario) return null;
    return loadWorld(catalog, campaign, scenario, EFFECTS, codeKey === "" ? [] : codeKey.split("\0"));
  }, [catalog, hasSave, campaign, scenario, codeKey]);

  const input: BriefingInput | null = useMemo(
    () => (save && world ? { world, log: save.log, seatCount: save.seatCount, seats, ringBearer, difficulty, startingResources, choices, leftOut, acceptPenalty: accepted, modeCard: modeCard ?? undefined } : null),
    [save, world, seats, ringBearer, difficulty, startingResources, choices, leftOut, accepted, modeCard],
  );
  const result = useMemo(() => (input ? briefing(input) : null), [input]);
  const facts = useMemo(() => (world ? scenarioFacts(world, difficulty) : null), [world, difficulty]);
  const codes = useMemo(() => (world ? dealtCodes(world.scenario) : new Set<string>()), [world]);
  const frame = {
    testID: "briefing",
    scenarioId,
    backLabel: w.navPath,
    onBack: () => goBack(router, saveId ? { pathname: "/path/[saveId]", params: { saveId } } : "/"),
    ...(save ? { onBooklet: () => router.push({ pathname: "/booklet/[id]", params: bookletParams(save.campaignId, scenarioId) }) } : {}),
  } as const;
  if (!loaded) {
    return (
      <BriefingScreen {...frame} banner={null}>
        <View className="mt-10">
          <RingLoader label={w.briefingLoading} />
        </View>
      </BriefingScreen>
    );
  }
  if (soon) {
    return (
      <BriefingScreen {...frame} banner={null}>
        <BodyText tone="muted" className="mt-4" testID="briefing-coming-soon">
          {soon}
        </BodyText>
      </BriefingScreen>
    );
  }
  if (!save || !campaign || !scenario || !world || !input || !result || !facts) {
    return (
      <BriefingScreen {...frame} banner={null}>
        <BodyText tone="danger" className="mt-4">
          {w.briefingNotHere}
        </BodyText>
      </BriefingScreen>
    );
  }

  const englishOf = (code: string) => world.cards.get(code)?.name ?? code;
  const nameOf = (code: string) => shownName(code, englishOf(code));
  const faceOf = (code: string) => heroFace(briefingDecks.faces, code, world.cards.get(code)?.name ?? code);
  const asked = result.needs ? needWords(result.needs.seat, result.needs.options, (code) => world.cards.get(code)?.traits ?? [], englishOf, w, shownName) : null;
  // What the choice is, when the options alone do not say (a search of the encounter deck for cards the log's line removes).
  const intro = asked?.intro ?? result.needs?.note ?? null;
  const completed = save.log.completed.includes(scenario.id);
  // With the other versions of them the decks hold (ltp.fellowship-of-heroes: the name is what fell).
  const fell = save.log.fallenHeroesBySeat.flat();
  const fallen = [...fell, ...fallenVersions(fell, [...savedDecks.flatMap((deck) => deck.heroes), ...seats.flatMap((seat) => seat.heroes)], (code) => world.cards.get(code)?.name)];

  function pick(seat: number, deckId: string): void {
    setPicked((current) => current.map((item, index) => (index === seat ? deckId : item)));
    // Another deck has other heroes: the player states the win and picks the hero again.
    setBurglar((current) => current.map((item, index) => (index === seat ? null : item)));
    setAcceptedFor(null);
    setMade([]);
  }

  // A boon left out asks nothing for it, so the answers given so far are asked again.
  function toggleBoon(key: string): void {
    setLeftOut((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
    setMade([]);
  }

  // Opens the hero list for a seat: in place of `out`, or, for a trade, after the player names the hero to trade.
  function chooseHero(seat: number, out: string | null): void {
    if (!saveId) return;
    const party = seats[seat]?.heroes ?? [];
    const others = seats.filter((_, index) => index !== seat).flatMap((item) => item.heroes);
    router.push(heroSwapHref(saveId, briefingId, seat, party, others, out, result?.penaltyWaived ?? false));
  }

  function onDeal(): void {
    if (!input || !result?.dealable || !save) return;
    const stored = {
      scenarioId: scenario?.id ?? "",
      difficulty,
      ...(startingResources !== undefined ? { startingResources } : {}),
      seats: seats.map(storedSeat),
      ringBearer,
      choices: [...choices],
      acceptPenalty: accepted,
      ...(modeCard ? { modeCard } : {}),
      pool: { leftOut: [...leftOut] },
    };
    const problem = attempt(() => {
      const dealt = deal(save, world ?? input.world, stored, dealSeed(), Date.now());
      if (!dealt.ok) return dealt.briefing.problems.map((problem) => problem.message).join(" ");
      // The open scenario this deal drops may be over (lost or won, not yet closed): it keeps its run.
      if (save.active) recordUnclosedRun(catalog, user, save.id);
      writeDealt(user, dealt.save);
      router.replace({ pathname: "/table/[saveId]", params: { saveId: save.id } });
      return null;
    });
    if (problem != null) setDealError(problem);
  }

  const changeLines = result.steps.filter((step) => step.n >= 3).flatMap((step) => step.did.map((line, index) => ({ key: `${step.n}-${index}`, line })));

  return (
    <BriefingScreen
      {...frame}
      campaignCard={world.scenario.campaignCard}
      stages={world.scenario.stages}
      banner={<ScenarioBanner facts={facts} eyebrow={w.briefingEyebrow({ number: facts.number, campaign: campaign.name })} scenarioId={scenario.id} />}
      bar={
        <DealBar problems={result.problems} dealError={dealError} dropsOpen={save.loadout != null} dealable={result.dealable} waiting={asked?.waiting ?? null} onDeal={onDeal}>
          {result.penaltyAdded > 0 && !accepted ? (
            <View className="items-start">
              <TextButton label={w.briefingAcceptPenalty({ threat: result.penaltyAdded })} testID="accept-penalty" tone="accent" onPress={() => setAcceptedFor(swapKey)} />
            </View>
          ) : null}
        </DealBar>
      }
      aside={
        <>
          {changeLines.length > 0 ? (
            <View testID="briefing-checklist" className="mt-5 gap-1">
              <Section title={w.briefingBeforeDeal} />
              {changeLines.map((item) => (
                <Label key={item.key} tone="muted">
                  {item.line}
                </Label>
              ))}
            </View>
          ) : null}
          {result.penaltyWaived ? (
            <Label tone="muted" className="mt-2">
              {w.briefingPenaltyWaived}
            </Label>
          ) : null}

          <EncounterDetails facts={facts} codes={codes} />
        </>
      }
    >
      {completed ? (
        <BodyText tone="muted" className="mt-3" testID="briefing-replay">
          {w.briefingReplay}
        </BodyText>
      ) : null}

      {/* Dream-chaser: XP is spent only before or after a scenario (dcce.scalable-upgradable), so the reminder comes before the deal. */}
      {campaign.xp && xpUnspentOf(save.log) > 0 ? (
        <BodyText className="mt-3" testID="briefing-xp-unspent">
          {w.briefingXpUnspent({ xp: xpUnspentOf(save.log) })}
        </BodyText>
      ) : null}

      {/* The difficulty first: it is decided before the deck, and it must be seen before Deal (it is named over Deal too). */}
      <DifficultyPicker facts={facts} difficulty={difficulty} onDifficulty={changeDifficulty} nightmare={nightmare} startingResources={resources.shown} onStartingResources={resources.pick} />
      {campaign.xp ? <ModePicker mode={modeCard} onMode={setPickedMode} testIDPrefix="mode" campaignName={campaign.name} /> : null}

      {seats.map((seat, index) => (
        <SeatPicker
          key={index}
          index={index}
          seatCount={seatCount}
          decks={briefingDecks}
          picked={seat.deckId}
          heroes={seat.heroes}
          fallen={fallen}
          campaign={{
            swaps,
            canTrade: logged[index] ?? false,
            // The hero list (hero-swap route) writes the swap to the save; the briefing reads it again on focus.
            onReplace: (out) => chooseHero(index, out),
            onTrade: () => chooseHero(index, null),
            onUnswap: (played) => update({ ...save, log: { ...save.log, heroSwaps: withoutSwap(swaps, index, played) } }),
          }}
          needsRingBearer={result.needsRingBearer}
          saga={campaign?.saga ?? false}
          ringBearer={ringBearer}
          onPick={(deckId) => pick(index, deckId)}
          onRingBearer={setRingBearer}
          nameOf={nameOf}
          burglar={burglarChoice(fanMadeShown(), masterBurglarHeroes(seat.heroes, world.cards), seat.masterBurglar, (hero) => setBurglar((current) => current.map((item, at) => (at === index ? hero : item))))}
        />
      ))}

      <PoolBoons boons={result.optionalBoons} leftOut={leftOut} seatCount={seatCount} nameOf={nameOf} onToggle={toggleBoon} />

      {made.map((answer, index) => (
        <View key={`${index}-${answer.option}`} testID={`briefing-chosen-${index}`} className="mt-4 flex-row items-center gap-3">
          <View className="min-w-0 flex-1">
            <Section title={w.briefingSeatChose({ seat: answer.seat + 1 })} />
            <BodyText>{answer.label}</BodyText>
          </View>
          {/* Changing an answer asks again from it: a later seat's options can depend on it (a boon one seat took is not offered to the next). */}
          <TextButton label={w.briefingChange} testID={`choice-change-${index}`} tone="accent" accessibilityLabel={w.a11yChangeChoice({ seat: answer.seat + 1, label: answer.label })} onPress={() => setMade((current) => current.slice(0, index))} />
        </View>
      ))}

      {result.needs ? (
        <View testID="briefing-choice" className="mt-5">
          <Section title={w.briefingSeatChooses({ seat: result.needs.seat + 1 })} />
          {intro ? (
            <Label tone="muted" testID="briefing-choice-intro" className="mb-2">
              {intro}
            </Label>
          ) : null}
          <NeedChoices
            key={`${result.needs.seat}-${made.length}`}
            options={result.needs.options}
            {...(result.needs.words ? { words: result.needs.words } : {})}
            {...(asked ? { cardWord: asked.cardWord } : {})}
            nameOf={nameOf}
            englishOf={englishOf}
            faceOf={faceOf}
            onChoose={(option, label) => {
              const seat = result.needs?.seat ?? 0;
              setMade((current) => [...current, { seat, option, label }]);
            }}
          />
        </View>
      ) : null}

    </BriefingScreen>
  );
}
