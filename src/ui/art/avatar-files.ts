// The packed avatar masters as bundled assets (Metro needs the literal paths). Geometry is in avatar-frames.ts, which scripts also read, so the requires live here.
import type { AvatarKind } from "./avatar-frames.ts";

export const AVATAR_FILES: Readonly<Record<AvatarKind, number>> = {
  hero: require("../../../assets/images/avatars/hero.png") as number,
  ally: require("../../../assets/images/avatars/ally.png") as number,
  enemy: require("../../../assets/images/avatars/enemy.png") as number,
  location: require("../../../assets/images/avatars/location.png") as number,
};
