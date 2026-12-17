// How the online screens say a time and a day (docs/design-system.md, Online play, Words): the clock as the device shows it ("14:02"), and a day as "15 December", with the year only when it is not the current one. One place,
// so the chat, the reminders, the name sheet and the ban sentence read alike. Pure.

import { wordsNow, type Words } from "../../ui/words";

/** The time of day, 24 hours, in the device's time zone ("14:02"). */
export const timeOfDay = (at: number, w: Words = wordsNow()): string => new Date(at).toLocaleTimeString(w.dateLocale, { hour: "2-digit", minute: "2-digit" });

/**
 * The day, in the device's time zone ("15 December"), with the year when it differs from `now`'s ("15 December 2027"); with no `now` the year always shows, for a sentence that is read as a record (a ban's end). `utc` reads the day in UTC,
 * so that sentence reads the same on every device.
 */
export function dayLabel(at: number, now?: number, utc = false, w: Words = wordsNow()): string {
  const timeZone = utc ? "UTC" : undefined;
  const yearOf = (time: number): string => new Intl.DateTimeFormat(w.dateLocale, { year: "numeric", timeZone }).format(new Date(time));
  const sameYear = now !== undefined && yearOf(at) === yearOf(now);
  return new Intl.DateTimeFormat(w.dateLocale, sameYear ? { day: "numeric", month: "long", timeZone } : { day: "numeric", month: "long", year: "numeric", timeZone }).format(new Date(at));
}
