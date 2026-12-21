// The sentence that names a table's difficulty in a bot post (table-post.ts, spectate-post.ts, tell-open.ts): the difficulty, and for a house rule table the resources each hero starts with and the mark that says it is a
// house rule (docs/brief.md, Core round). A number the difficulty does not allow as a house rule (2 or 3 on Easy, 1 to 3 on Normal, none on another) is left out, so the post never says a number the app cannot deal; `houseRuleAllowed` in `src/campaign/online/protocol/common.ts` is the same rule, which this Worker cannot import.

/** The text after a post's first sentence: empty for no difficulty, " Easy difficulty." as printed, " Easy difficulty, 3 resources each (house rule)." with a number. */
export function levelOf(difficulty: string | null, startingResources?: number): string {
  if (!difficulty) return "";
  const count = startingResources;
  const house = typeof count === "number" && (difficulty === "Easy" ? count === 2 || count === 3 : difficulty === "Normal" && Number.isInteger(count) && count >= 1 && count <= 3);
  return house ? ` ${difficulty} difficulty, ${startingResources} ${startingResources === 1 ? "resource" : "resources"} each (house rule).` : ` ${difficulty} difficulty.`;
}
