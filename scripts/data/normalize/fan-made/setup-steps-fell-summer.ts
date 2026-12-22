// The Setup steps of A Long-extended Party's Fell Summer (docs/scenarios/fell-summer.md, Data); the reader is normalize/fan-made/setup-fell-summer.ts. They are part of `SetupStep` (setup-text.ts).
export type FellSummerStep =
  | "eachPlayerEngagesCopy" // Pies for the Party, "Each player searches the encounter deck for a copy of Westfarthing Rascals and engages it"
  | "takeRandomFoodObjective" // Pies for the Party, "Each player randomly selects a Food objective and puts it into play under their control with 5 resource tokens on it": `count` the tokens
  | "buildWolfDeck" // Sundown on the Shire, "Create the Wolf deck (see rules)": `codes` the deck's enemies
  | "takeRandomChicken" // Sundown on the Shire, "Each player takes control of a random Chicken objective"
  | "chooseDeparture" // Sundown on the Shire, "... and choose when to leave: After Breakfast / Second Breakfast / Luncheon": `codes` Morning
  | "buildSchemeDeck" // Strange News in Bree, "Search the encounter deck for the 6 Scheme side quests, shuffle them together, and place them next to the quest deck"
  | "placeProgressOn" // Strange News in Bree, "Add Control the Town to the staging area, Bree side faceup, and place 6 progress tokens on it": `count` the tokens
  | "buildBreeLandersDeck" // Fangs in the Dark, "Create the Bree-landers deck and the play area containing Wolfsbane Jack (see rules)": `codes` the Bree-landers cards
  | "eachPlayerAddsCopy" // Fangs in the Dark, "Each player (including the Bree-landers) searches the encounter deck for a copy of Stalking Wolf and adds it to the staging area"
  | "takeRaft" // The Brandywine Pursuit, "Each player takes control of 1 copy of Makeshift Raft and places 15 resource tokens on it": `count` the tokens
  | "buildRiverDeck" // The Brandywine Pursuit, "Create the River deck (see rules) and set it next to the quest deck": `codes` the Main Current locations
  | "discardUntilBrigands"; // The Brandywine Pursuit, "Shuffle the encounter deck and discard cards until 1 Per Player Brigand enemies are discarded"
