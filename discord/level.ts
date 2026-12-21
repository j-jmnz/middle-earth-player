// The sentence that names a table's difficulty in a bot post (table-post.ts, spectate-post.ts, tell-open.ts): the difficulty, and for a house rule table the resources each hero starts with and the mark that says it is a
// house rule (docs/brief.md, Core round). A value that is not a whole number from 1 to 3 is left out, so the post never says a number the app cannot deal.

/** The text after a post's first sentence: empty for no difficulty, " Easy difficulty." as printed, " Easy difficulty, 3 resources each (house rule)." with a number. */
export function levelOf(difficulty: string | null, startingResources?: number): string {
  if (!difficulty) return "";
  const house = typeof startingResources === "number" && Number.isInteger(startingResources) && startingResources >= 1 && startingResources <= 3;
  return house ? ` ${difficulty} difficulty, ${startingResources} ${startingResources === 1 ? "resource" : "resources"} each (house rule).` : ` ${difficulty} difficulty.`;
}
