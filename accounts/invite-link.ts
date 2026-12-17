// The invite link of a table, as the app builds it (src/campaign/online/invite.ts, `inviteLink`): the web app's origin and the room's code. Written here too, for this server imports nothing from `src/`.
export const inviteLink = (origin: string, code: string): string => `${origin.replace(/\/+$/, "")}/online/${code}`;
