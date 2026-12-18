import { wordsNow, type Words } from "../../../ui/words";

export const leaveSheetBody = (name: string, w: Words = wordsNow()): string => w.onSeLeaveSheetBody({ name });
export const giveSeatButton = (name: string, w: Words = wordsNow()): string => w.onSeGiveSeatButton({ name });
export const givenTitle = (name: string, w: Words = wordsNow()): string => w.onSeGivenTitle({ name });
export const takeSeatNote = (name: string, days: number, w: Words = wordsNow()): string => w.onSeTakeSeatNote({ name, days });
export const takeConfirmNote = (name: string, w: Words = wordsNow()): string => w.onSeTakeConfirmNote({ name });
