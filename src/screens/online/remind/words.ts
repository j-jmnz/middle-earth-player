import { wordsNow, type Words } from "../../../ui/words";

export const remindNote = (name: string, w: Words = wordsNow()): string => w.onReRemindNote({ name });
export const remindNext = (when: string, w: Words = wordsNow()): string => w.onReRemindNext({ when });
/** The short label of the button where a longer line does not fit (the take-seat panel): why a reminder cannot go. */
export const remindShort = (w: Words = wordsNow()) => ({ cannot_remind: w.onReShortCannot, no_discord: w.onReShortNoDiscord, dms_closed: w.onReShortClosed, remind_too_soon: w.onReShortTooSoon, forbidden: w.onReShortNoSecond }) as const;
export const remindCannot = (name: string, w: Words = wordsNow()): string => w.onReRemindCannot({ name });
export const remindNoDiscord = (name: string, w: Words = wordsNow()): string => w.onReRemindNoDiscord({ name });
export const remindClosed = (name: string, w: Words = wordsNow()): string => w.onReRemindClosed({ name });
export const remindTooSoon = (name: string, when: string, w: Words = wordsNow()): string => w.onReRemindTooSoon({ name, when });
