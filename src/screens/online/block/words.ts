import { wordsNow, type Words } from "../../../ui/words";

export const unblockHint = (name: string, w: Words = wordsNow()): string => w.onBlUnblockHint({ name });
export const blockedOn = (when: string, w: Words = wordsNow()): string => w.onBlBlockedOn({ when });
