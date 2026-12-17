import { wordsNow, type Words } from "../../../ui/words";


/** The sentence that goes with the link: who asks, which game and how hard. One sentence, then the link on its own line. */
export const inviteSentence = (host: string, scenario: string, difficulty: string, w: Words = wordsNow()): string => w.onInInviteSentence({ host, scenario, difficulty });
export const inviteMessage = (host: string, scenario: string, difficulty: string, link: string, w: Words = wordsNow()): string => `${inviteSentence(host, scenario, difficulty, w)}\n${link}`;
export const satTitle = (name: string, w: Words = wordsNow()): string => w.onInSatTitle({ name });
export const satBody = (name: string, scenario: string, w: Words = wordsNow()): string => w.onInSatBody({ name, scenario });
/** The wrong-code limit's line: how long the player waits before the next try, in whole minutes. */
export const joinLimited = (seconds: number, w: Words = wordsNow()): string => w.onInJoinLimited({ minutes: Math.max(1, Math.ceil(seconds / 60)) });

/** The title and the description of the card a pasted invite link shows. The page is static, so they do not name the table (scripts/webapp/site.ts, `withInviteCard`). */
export const inviteCard = (w: Words = wordsNow()): { title: string; text: string } => ({ title: w.onInInviteCardTitle, text: w.onInInviteCardText });
