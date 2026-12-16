// Whether this account blocked a player, read once from the account server (`GET /blocks`): a player who blocked the other sends and sees no thanks (the room refuses it). A list that did not load counts as not blocked.
import { useEffect, useState } from "react";

import { listBlocks } from "../../account/api";
import type { AccountIo } from "../../account/io";

export function useBlocked(io: AccountIo, publicId: string | undefined): boolean {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (publicId === undefined) return undefined;
    let current = true;
    void listBlocks(io).then((answer) => {
      if (current && answer.ok) setBlocked(answer.value.some((player) => player.publicId === publicId));
    });
    return () => {
      current = false;
    };
  }, [io, publicId]);
  return blocked;
}
