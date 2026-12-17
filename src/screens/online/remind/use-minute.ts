// The time, read again each minute: a week of absence and a day between two reminders are long, so the offer to take a seat and the time the next reminder is allowed need no finer clock.
import { useEffect, useState } from "react";

export function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
