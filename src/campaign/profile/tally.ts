// A count of games and wins with its rate, shared by the profile's figures. Pure.
export type Tally = { games: number; wins: number; rate: number | null };

export function tally(games: number, wins: number): Tally {
  return { games, wins, rate: games === 0 ? null : wins / games };
}
