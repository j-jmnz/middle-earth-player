// The Report sheet (docs/online-chat-duties.md, What the build keeps and for how long; docs/design-system.md, Online play): a reason from a short list and the messages of the other player that the reporter picks (five at most). The
// room reads the picked lines from its own buffer, so what the app sends is ids. The reporter may block the player from the sheet. Nobody tells the reported player who reported.
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import type { ChatStore } from "../../../campaign/online";
import { MAX_REPORT_PICKS, REPORT_REASONS as REASONS, type ReportReason } from "../../../campaign/online/protocol";
import { blockPlayer } from "../../account/api";
import type { AccountIo } from "../../account/io";
import { PrimaryButton, SecondaryButton, TextButton, ToggleChip } from "../../kit/chrome";
import { useUiScale } from "../../../ui/ui-scale";
import { Text } from "../../../ui/text";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { Sheet, useNight } from "../sheets";
import { blockArmed, blockButton, blockedDone } from "../words";
import { reportable, toggled } from "./picks";
import { linesOf, reportedOf, useChat } from "./use-chat";
import { reportDone, reportReasons, reportPicked, reportTitle } from "./words";
import { timeOfDay } from "../when";
import { useWords } from "../../../ui/words";

/** How long Send report waits for the room's answer before it says the report did not go. */
export const REPORT_WAIT_MS = 8_000;

// A check mark (U+2713).
const CHECK = String.fromCodePoint(0x2713);

type Step = "idle" | "sending" | "done" | "failed";
type BlockStep = "idle" | "armed" | "busy" | "done" | "failed";

function Box({ on }: { on: boolean }) {
  const s = useUiScale();
  const t = useTableTokens();
  return (
    <View style={{ width: 24 * s, height: 24 * s, borderRadius: 6 * s, borderWidth: 1.5, alignItems: "center", justifyContent: "center", borderColor: on ? t.accent : t.faint, backgroundColor: on ? t.accent : "transparent" }}>
      {on ? <Text style={{ color: t.onAccent, fontSize: 15 * s }}>{CHECK}</Text> : null}
    </View>
  );
}

export function ReportSheet({ visible, chat, seat, name, publicId, initial, io, onClose }: { visible: boolean; chat: ChatStore; seat: number | null; name: string; publicId: string; initial: readonly number[]; io: AccountIo; onClose: () => void }) {
  const w = useWords();
  const night = useNight();
  const s = useUiScale();
  const lines = useChat(chat, linesOf);
  const reported = useChat(chat, reportedOf);
  const [picked, setPicked] = useState<readonly number[]>(initial);
  const [reason, setReason] = useState<ReportReason>("abuse");
  const [held, setStep] = useState<Step>("idle");
  const [block, setBlock] = useState<BlockStep>("idle");
  const [was, setWas] = useState(reported);
  // The room's `chatReported` ends the wait: the step is derived, never set from an effect.
  const step: Step = held === "sending" && reported > was ? "done" : held;
  const muted = night ? "text-muted" : "text-inkMuted";
  const ink = night ? "text-bone" : "text-ink";
  const shown = reportable(lines, seat);

  // The room says `chatReported` when it took the report; a report it did not take (the rate, a lost socket) gives no answer, so the sheet says so after a wait.
  useEffect(() => {
    if (held !== "sending" || reported > was) return;
    const timer = setTimeout(() => setStep("failed"), REPORT_WAIT_MS);
    return () => clearTimeout(timer);
  }, [held, reported, was]);

  function send(): void {
    if (step === "sending") return;
    setWas(reported);
    setStep(chat.report({ about: publicId, ids: [...picked], reason }) ? "sending" : "failed");
  }
  async function blockNow(): Promise<void> {
    if (block === "idle" || block === "failed") return setBlock("armed");
    if (block !== "armed") return;
    setBlock("busy");
    const done = await blockPlayer(io, publicId);
    if (done.ok) chat.block(publicId);
    setBlock(done.ok ? "done" : "failed");
  }

  return (
    <Sheet visible={visible} onClose={onClose} closeLabel={w.onChReportCancel} testID="chat-report" title={reportTitle(name, w)}>
      {step === "done" ? (
        <View className="gap-4">
          <Text testID="chat-report-done" className={`text-body ${ink}`}>
            {reportDone(w)}
          </Text>
          <View className="items-start">
            <TextButton testID="chat-report-close" label={w.onChReportClose} tone={night ? "accent" : "ink"} onPress={onClose} />
          </View>
        </View>
      ) : (
        <View className="gap-3">
          <Text className={`text-label ${muted}`}>{w.onChReportBody}</Text>
          {shown.length === 0 ? <Text className={`text-body ${muted}`}>{w.onChReportNoMessages}</Text> : null}
          {shown.map((line) => (
            <Pressable key={line.id} testID={`chat-report-line-${line.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: picked.includes(line.id) }} accessibilityLabel={line.text} onPress={() => setPicked(toggled(picked, line.id))} style={{ minHeight: 48 * s, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 * s, paddingHorizontal: 12 * s }}>
              <View className="min-w-0 flex-1">
                <Text className={`font-display text-body ${ink}`}>{line.text}</Text>
                <Text className={`text-label ${muted}`}>{`${name} · ${timeOfDay(line.at)}`}</Text>
              </View>
              <Box on={picked.includes(line.id)} />
            </Pressable>
          ))}
          <Text className={`text-label ${muted}`}>{reportPicked(picked.length, MAX_REPORT_PICKS, w)}</Text>
          <View>
            <Text className={`mb-1 text-label ${muted}`}>{w.onChReportReason}</Text>
            <View className="flex-row flex-wrap" style={{ gap: 6 * s }}>
              {REASONS.map((one) => (
                <ToggleChip key={one} testID={`chat-report-reason-${one}`} label={reportReasons(w)[one]} selected={reason === one} onPress={() => setReason(one)} />
              ))}
            </View>
          </View>
          <Text className={`text-label ${muted}`}>{w.onChReportNote}</Text>
          {step === "failed" ? (
            <Text testID="chat-report-failed" className="text-label text-danger">
              {w.onChReportFailed}
            </Text>
          ) : null}
          {block === "failed" ? (
            <Text testID="chat-report-block-failed" className="text-label text-danger">
              {w.onBlockFailed}
            </Text>
          ) : null}
          {block === "done" ? (
            <Text testID="chat-report-block-done" className={`text-label ${muted}`}>
              {blockedDone(name, w)}
            </Text>
          ) : null}
          <View className="gap-2">
            <PrimaryButton testID="chat-report-send" label={step === "sending" ? w.onChReportSending : w.onChReportSend} surface={night ? "night" : "paper"} disabled={step === "sending"} onPress={send} />
            {block === "done" ? null : <SecondaryButton testID="chat-report-block" label={block === "armed" || block === "busy" ? blockArmed(name, w) : blockButton(name, w)} tone={block === "armed" || block === "busy" ? "danger" : "accent"} paper={!night} disabled={block === "busy"} onPress={() => void blockNow()} />}
            <View className="items-center">
              <TextButton testID="chat-report-cancel" label={w.onChReportCancel} tone={night ? "accent" : "ink"} onPress={onClose} />
            </View>
          </View>
        </View>
      )}
    </Sheet>
  );
}
