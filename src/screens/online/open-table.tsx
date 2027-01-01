// The standalone briefing's Online choice (docs/design-system.md, Online play; docs/brief.md, Screens): the table options and the Open table bar. Open table checks the player's standing with the account server (signed in, a display
// name), opens the room with the briefing's choices, sends the host's deck and goes to the waiting room, `/online/<code>`. A signed-out player gets the sign-in sheet and comes back with every choice kept (return.ts). Shown only
// where online play is live; the briefing renders none of it otherwise.
import { useRouter } from "expo-router";
import { useState } from "react";
import { Platform, View } from "react-native";

import type { BriefingSeat, Problem } from "../../campaign/briefing";
import { faceOf, onlineConfig, onlineDeckOf, openSpecOf } from "../../campaign/online";
import { foldRounds } from "../../play/store/log/rounds";
import type { World } from "../../campaign/world";
import type { Difficulty, StartingResources } from "../../catalog/scenario-data";
import { useDatabases } from "../data/databases";
import { BodyText, Label, PrimaryButton, SecondaryButton, Section, Segmented, SettingSwitch } from "../kit/chrome";
import { problemWords } from "../briefing/words";
import { DealLayout } from "../briefing/deal-layout";
import { keptChoices, readChoices, type BriefingChoices } from "./choices";
import { startHosting, type Hosting } from "./host-run";
import { standingOf } from "./open-run";
import { NameSheet, SignInSheet } from "./sheets";
import { useOnlineAccount } from "./use-account";
import { useClaimReturn } from "./use-return";
import { finishBriefingReturn } from "./return";
import { notOpenedWords } from "./words";
import { worldForCatalog } from "./world-for";
import { useWords, wordsNow } from "../../ui/words";
import { useSizeClass } from "../../ui/use-size-class";

/** A random text for the session: a message id is never the same as one an earlier session of this seat sent. */
export const nonceOf = (bytes: Uint8Array): string => [...bytes].map((byte) => byte.toString(36)).join("");

const VISIBILITY = [wordsNow().onPrivateWord, wordsNow().onPublicWord] as const;

export type TableOptions = { openHands: boolean; spectators: boolean; isPublic: boolean; announce: boolean };

/** The Table section: Private or Public, what a public table makes visible, the Discord announcement (a public table only) and the room's two options. */
export function TableOptionsSection({ options, onChange }: { options: TableOptions; onChange: (next: TableOptions) => void }) {
  const w = useWords();
  const { size } = useSizeClass();
  return (
    <View testID="online-table-options" className="mt-5">
      <Section title={w.onTableTitle} />
      <Segmented options={VISIBILITY} value={options.isPublic ? w.onPublicWord : w.onPrivateWord} onChange={(next) => onChange({ ...options, isPublic: next === w.onPublicWord, announce: next === w.onPublicWord && options.announce })} testIDPrefix="online-visibility" accessibilityLabel={w.onTableTitle} stretch={size === "compact"} />
      <Label tone="muted" testID={options.isPublic ? "online-public-line" : "online-private-line"} className="mb-1 mt-3">
        {options.isPublic ? w.onPublicLine : w.onPrivateLine}
      </Label>
      {options.isPublic ? (
        <>
          <Label tone="muted" testID="online-public-seen" className="mb-1">
            {w.onPublicSeenLine}
          </Label>
          <SettingSwitch testID="online-announce" label={w.onAnnounceLabel} detail={w.onAnnounceHelp} value={options.announce} onChange={(announce) => onChange({ ...options, announce })} />
        </>
      ) : null}
      <SettingSwitch testID="online-open-hands" label={w.onOpenHandsLabel} detail={w.onOpenHandsHelp} value={options.openHands} onChange={(openHands) => onChange({ ...options, openHands })} />
      <SettingSwitch testID="online-spectators" label={w.onSpectatorsLabel} detail={w.onSpectatorsHelp} value={options.spectators} onChange={(spectators) => onChange({ ...options, spectators })} />
    </View>
  );
}

/** Takes the claim a sign-in's browser handed back to this briefing and gives the choices that were kept to `restore`. Renders the sentence of a failed sign-in. */
export function OnlineReturn({ scenarioId, restore }: { scenarioId: string; restore: (choices: BriefingChoices) => void }) {
  const router = useRouter();
  const { io } = useOnlineAccount();
  const [said, setSaid] = useState<string | null>(null);
  useClaimReturn(
    (claim) => {
      void finishBriefingReturn(io, claim, scenarioId).then((done) => {
        const choices = readChoices(done.choices);
        if (choices) restore(choices);
        setSaid(done.say?.failed ? done.say.text : null);
      });
    },
    () => router.replace({ pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId } }),
  );
  return said ? (
    <BodyText tone="danger" testID="online-return-said" className="mt-3">
      {said}
    </BodyText>
  ) : null;
}

type BarProps = {
  scenarioId: string;
  world: World;
  difficulty: Difficulty;
  /** The house rule number the briefing dealt, or undefined for a table as printed. */
  startingResources: StartingResources | undefined;
  seat: BriefingSeat;
  ringBearer: string | null;
  options: TableOptions;
  problems: readonly Problem[];
  dealable: boolean;
};

/** The Open table bar: the briefing's problems in danger, the line about what comes next, and Open table. While the table opens, the line says so and Cancel stops it. */
export function OnlineBar({ scenarioId, world, difficulty, startingResources, seat, ringBearer, options, problems, dealable }: BarProps) {
  const w = useWords();
  const { size, small } = useSizeClass();
  const router = useRouter();
  const { user, catalog } = useDatabases();
  const { io } = useOnlineAccount();
  const [sheet, setSheet] = useState<"sign-in" | "name" | null>(null);
  const [opening, setOpening] = useState<Hosting | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  // Until Open table is tapped, a missing deck is a hint and not a fault.
  const [tried, setTried] = useState(false);

  const choices: BriefingChoices = { online: true, difficulty, ...(startingResources !== undefined ? { startingResources } : {}), deckId: seat.deckId, ringBearer, openHands: options.openHands, spectators: options.spectators, isPublic: options.isPublic, announce: options.announce };

  async function open(): Promise<void> {
    if (opening) return;
    setSaid(null);
    if (!dealable) return setTried(true);
    const standing = await standingOf(io);
    if (standing.kind === "sign-in") return setSheet("sign-in");
    if (standing.kind === "name") return setSheet("name");
    if (standing.kind === "say") return setSaid(standing.text);
    const deck = onlineDeckOf(seat, ringBearer);
    const config = onlineConfig({ foldRounds, worldFor: worldForCatalog(catalog), nonce: nonceOf(io.random(9)), difficulty, openSpec: openSpecOf(scenarioId, difficulty, { openHands: options.openHands, spectators: options.spectators }, options.isPublic, options.announce, startingResources) });
    const hosting = startHosting({ user, io, config, deck, face: faceOf(world, 0, deck, options.openHands), deckId: seat.deckId });
    if (hosting === null) return setSaid(w.onTableNotOpened);
    setOpening(hosting);
    const done = await hosting.done;
    // A newer opening ends this one as cancelled and keeps its own Cancel.
    setOpening((now) => (now === hosting ? null : now));
    if (done.kind === "opened") return router.replace({ pathname: "/online/[code]", params: { code: done.code } });
    if (done.kind === "blocked") {
      if (done.reason === "cancelled") return;
      if (done.reason === "no_name") return setSheet("name");
      if (done.reason === "unauthorized") return setSheet("sign-in");
    }
    setSaid(notOpenedWords(done, Platform.OS === "web"));
  }

  const notes = (
    <>
      {/* One reason at a time on a small phone, as the Deal bar gives. */}
      {(small ? problems.slice(0, 1) : problems).map((problem, index) => {
        const hint = problem.rule === w.onNoDeckRule && !tried;
        return (
          <Label key={`${index}-${problem.message}`} tone={hint ? "muted" : "danger"} className={small ? "text-center" : ""} testID={`briefing-error-${index}`}>
            {problem.rule === w.onNoDeckRule ? w.onChooseDeck : problemWords(problem)}
          </Label>
        );
      })}
      {said ? (
        <Label tone="danger" testID="online-open-said" className={small ? "text-center" : ""}>
          {said}
        </Label>
      ) : null}
      <Label tone="muted" testID="online-open-note" className={size === "compact" ? "text-center" : ""}>
        {opening ? w.onOpeningLine : options.isPublic ? w.onOpenPublicNote : w.onOpenNote}
      </Label>
    </>
  );
  const sheets = (
    <>
      <SignInSheet
        visible={sheet === "sign-in"}
        onClose={() => setSheet(null)}
        io={io}
        purpose={{ kind: "briefing", scenarioId, keep: () => keptChoices(choices) }}
        onSignedIn={() => {
          setSheet(null);
          void open();
        }}
      />
      <NameSheet
        visible={sheet === "name"}
        onClose={() => setSheet(null)}
        io={io}
        onSaved={() => {
          setSheet(null);
          void open();
        }}
      />
    </>
  );
  return <DealLayout notes={notes} action={opening ? <SecondaryButton testID="online-open-cancel" label={w.onCancelOpen} tone="bone" onPress={() => opening.cancel()} /> : <PrimaryButton testID="online-open" label={w.onOpenTable} onPress={() => void open()} />} extra={sheets} />;
}

