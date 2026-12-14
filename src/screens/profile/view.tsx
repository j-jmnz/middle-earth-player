// The Profile (docs/design-system.md, Profile): what this device's runs say about the player, worked out here with no request.
// Four tiles, then Quests and Heroes you play most as rows with a bar of the player's win rate; on a wide screen the two lists
// stand side by side; Compare with all players (when the stats server is live) puts everyone's rate beside each. The runs are read and folded after the first paint (profile/read.ts caches the rows).
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { profileOf, type Profile } from "../../campaign/profile/profile";
import { isPlayable } from "../../campaign/playable";
import { BOXES, scenarioName } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { listFeats } from "../data/feat-store";
import { deckFaces } from "../deck/store";
import { BodyText, ListRow, markedSphere, NavBar, Screen, ScreenScroll, Section, StatTile } from "../kit/chrome";
import { afterPaint } from "../nav/after-paint";
import { goBack } from "../nav/go-back";
import { useSizeClass } from "../../ui/use-size-class";
import { SPHERE_TINT } from "../../ui/icon-map";
import { plural } from "../history/words";
import { loadTotals, totalsLive, useTotals } from "../stats/totals";
import { CompareSection } from "./compare-section";
import { heroFigure, questFigure } from "./compare";
import { Portrait, RateRow } from "./rows";
import { readProfileRuns } from "./read";
import { EndingsSections } from "./sections/endings";
import { PaceSection } from "./sections/pace";
import { PlaySection } from "./sections/play";
import { PairsSection, ProgressSection } from "./sections/progress";
import { SetupSection } from "./sections/setup";
import { heroLine, playedWords, PROFILE_EMPTY, questLine, rateWords } from "./words";

// How many heroes the list shows.
const HERO_LIMIT = 8;

type Shown = { profile: Profile; faces: ReturnType<typeof deckFaces>; feats: number };

export function ProfileView() {
  const router = useRouter();
  const { catalog, user } = useDatabases();
  const { size } = useSizeClass();
  const wide = size !== "compact";
  // Null until the first paint is done and the runs are folded.
  const [shown, setShown] = useState<Shown | null>(null);
  // Compare with all players: nothing is asked until the tap (stats/totals.ts). `comparing` is whether the marks are shown.
  const [comparing, setComparing] = useState(false);
  const { totals, status } = useTotals();
  const compare = totalsLive();
  const everyone = comparing ? totals : null;
  const compareNow = () => {
    setComparing(true);
    void loadTotals();
  };

  useFocusEffect(
    useCallback(() => {
      return afterPaint(() => {
        const rows = readProfileRuns(user);
        const faces = deckFaces(catalog, rows.flatMap((run) => run.heroes.flat()));
        const boxes = BOXES.map((box) => ({ id: box.id, name: box.name, scenarios: box.scenarios.filter(isPlayable) }));
        const profile = profileOf(rows, (code) => faces.get(code)?.sphereCode ?? null, boxes);
        setShown({ profile, faces, feats: listFeats(user).length });
      });
    }, [catalog, user]),
  );

  const total = shown?.profile.total;
  const empty = shown != null && total?.games === 0;

  const tiles = (
    <View className="flex-row gap-2" testID="profile-tiles">
      <StatTile testID="profile-games" label="Games" value={total ? String(total.games) : "–"} />
      <StatTile testID="profile-won" label="Won" value={total ? String(total.wins) : "–"} />
      <StatTile testID="profile-rate" label="Win rate" value={rateWords(total?.rate ?? null) ?? "–"} />
      <StatTile testID="profile-played" label="Played" value={total && total.activeMs > 0 ? playedWords(total.activeMs) : "–"} />
    </View>
  );

  const quests = shown?.profile.byScenario.map((quest) => (
    <RateRow
      key={quest.scenarioId}
      testID={`profile-quest-${quest.scenarioId}`}
      title={scenarioName(quest.scenarioId)}
      rate={quest.rate}
      rateWords={rateWords(quest.rate)}
      line={questLine(quest.games, quest.averageRounds)}
      said={`${scenarioName(quest.scenarioId)}, ${rateWords(quest.rate) ?? "no"} won, ${questLine(quest.games, quest.averageRounds)}`}
      {...(everyone ? { all: questFigure(everyone, quest.scenarioId), allTestID: `profile-all-${quest.scenarioId}` } : {})}
    />
  ));
  const heroes = shown?.profile.byHero.slice(0, HERO_LIMIT).map((hero) => {
    const face = shown.faces.get(hero.code);
    const name = face?.name ?? hero.code;
    const sphere = markedSphere(hero.sphere);
    const line = heroLine(face?.sphereName ?? null, hero.games);
    return (
      <RateRow
        key={hero.code}
        testID={`profile-hero-${hero.code}`}
        title={name}
        rate={hero.rate}
        rateWords={rateWords(hero.rate)}
        line={line}
        said={`${name}, ${rateWords(hero.rate) ?? "no"} won, ${line}`}
        {...(everyone ? { all: heroFigure(everyone, hero.code), allTestID: `profile-all-${hero.code}` } : {})}
        leading={<Portrait code={hero.code} imagesrc={face?.imagesrc ?? null} tint={sphere ? (SPHERE_TINT[sphere] ?? "faint") : "faint"} />}
      />
    );
  });

  const compact = !wide;
  const compareBlock = compare ? <CompareSection open={comparing} status={status} made={everyone ? { at: everyone.madeAt, games: everyone.all.games } : null} onCompare={compareNow} onHide={() => setComparing(false)} /> : null;
  const questsBlock = (
    <View className={wide ? "flex-1" : undefined} testID="profile-quests">
      <Section title="Quests" />
      {quests}
    </View>
  );
  const heroesBlock = (
    <View className={wide ? "flex-1" : undefined} testID="profile-heroes">
      <Section title="Heroes you play most" />
      {heroes}
    </View>
  );

  return (
    <Screen testID="profile" scene="calm">
      <NavBar onBack={() => goBack(router, "/history")} backTestID="profile-back" title="Profile" />
      <ScreenScroll max="wide" testID="profile-scroll">
        {empty ? (
          <BodyText tone="muted" className="mt-4" testID="profile-empty">
            {PROFILE_EMPTY}
          </BodyText>
        ) : (
          <>
            <View className="pt-1">{tiles}</View>
            {shown ? (
              <>
                {/* Wide: under the two lists. Compact: under the tiles, above Quests, so the control that adds the marks is read before the rows that get them. */}
                {compact ? compareBlock : null}
                {wide ? (
                  <View className="mt-2 flex-row items-start gap-6">
                    {questsBlock}
                    {heroesBlock}
                  </View>
                ) : (
                  <>
                    {questsBlock}
                    {heroesBlock}
                  </>
                )}
                {wide ? compareBlock : null}
                <EndingsSections endings={shown.profile.endings} wide={wide} />
                <SetupSection setup={shown.profile.setup} wide={wide} />
                {shown.profile.play ? <PlaySection play={shown.profile.play} wide={wide} /> : null}
                <PaceSection pace={shown.profile.pace} wide={wide} />
                <ProgressSection progress={shown.profile.progress} wide={wide} />
                <PairsSection pairs={shown.profile.pairs} nameOf={(code) => shown.faces.get(code)?.name ?? code} wide={wide} />
                {shown.feats > 0 ? (
                  <View className="mt-2">
                    <ListRow testID="profile-feats" label="Feats" detail={`${plural(shown.feats, "feat")} earned`} onPress={() => router.push("/feats")} />
                  </View>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </ScreenScroll>
    </Screen>
  );
}
