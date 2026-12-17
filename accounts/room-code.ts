// A room's code: 128 random bits as base64url, 22 characters (`randomId(16)` in encode.ts, which the room server calls). The account server checks the shape and never makes one.
export const ROOM_CODE = /^[A-Za-z0-9_-]{22}$/;
export const isRoomCode = (value: unknown): value is string => typeof value === "string" && ROOM_CODE.test(value);
