// The claim in the address the browser comes back to, and the code the player types (claim.ts).
import { describe, expect, it } from "vitest";

import { claimFromAddress, typedClaim } from "./claim";

describe("the claim", () => {
  it("is read from the web app's address and from the app's own scheme", () => {
    const claim = "A".repeat(43);
    expect(claimFromAddress(`https://app.example/settings/saves?claim=${claim}`)).toBe(claim);
    expect(claimFromAddress(`middleearthplayer://settings/saves?claim=${claim}`)).toBe(claim);
    expect(claimFromAddress(`?x=1&claim=ab-_9#top`)).toBe("ab-_9");
  });

  it("is null when the address has none, an empty one or one with other characters", () => {
    expect(claimFromAddress("https://app.example/settings/saves")).toBeNull();
    expect(claimFromAddress("https://app.example/settings/saves?claim=")).toBeNull();
    expect(claimFromAddress("https://app.example/settings/saves?claim=a<b>")).toBeNull();
    expect(claimFromAddress("https://app.example/?notclaim=abc")).toBeNull();
  });

  it("takes the spaces out of what the player types", () => {
    expect(typedClaim(" ab23 cd45\n")).toBe("ab23cd45");
  });
});
