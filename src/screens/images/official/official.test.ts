// The pure parts of the official downloads (docs/architecture.md, Official pictures on the phone and the desktop): which names and addresses are a picture's, the rows the queue reads, when the first-launch
// sheet shows, the stored answer, and that a checkout's list is empty, so every build but a release's bundles every picture.
import { describe, expect, it } from "vitest";

import { officialAskShows } from "./ask";
import { OFFICIAL, isPictureName, namesOf, officialUrl, queueFiles, type OfficialFile } from "./files";
import { OFFICIAL_FILES } from "./list";
import { parseAnswer } from "./prefs";
import { TABLES } from "../../../ui/words";
import { askSentence, runLine } from "./words";

const MD5 = "0123456789abcdef0123456789abcdef";
const file = (key: string, letter: string): OfficialFile => ({ key, name: `${key}.${MD5}.jpg`, sha256: letter.repeat(64), size: 1000, width: 800, height: 1200 });

describe("the official pictures' files", () => {
  it("takes only a file name of the site's form", () => {
    for (const name of [`01001.${MD5}.jpg`, `01001.B.${MD5}.jpg`, `01119.scene.${MD5}.png`, `a-b_c.${MD5}.jpg`]) expect(isPictureName(name), name).toBe(true);
    for (const name of ["", "01001.jpg", `01001.${MD5}.gif`, `../x.${MD5}.jpg`, `a/b.${MD5}.jpg`, `.${MD5}.jpg`, `01001.${MD5.toUpperCase()}.jpg`, `01001.${MD5}.jpg?x=1`, `01001.${MD5}.jpg#x`, `01001.${MD5}0.jpg`, `01 001.${MD5}.jpg`, `%2e%2e.${MD5}.jpg`])
      expect(isPictureName(name), name).toBe(false);
    expect(officialUrl(`01001.${MD5}.jpg`)).toBe(`https://ringsplayer.app/assets/assets/scans/01001.${MD5}.jpg`);
  });

  it("gives the queue each row under the one group, and each hash its site name", () => {
    const files = [file("01001", "a"), file("01001.B", "b")];
    expect(queueFiles(files)).toEqual([
      { key: "01001", publisher: OFFICIAL, sha256: "a".repeat(64), size: 1000, width: 800, height: 1200 },
      { key: "01001.B", publisher: OFFICIAL, sha256: "b".repeat(64), size: 1000, width: 800, height: 1200 },
    ]);
    expect(namesOf(files).get("b".repeat(64))).toBe(`01001.B.${MD5}.jpg`);
  });

  it("is empty in a checkout: only a release's pack lists a picture for download", () => {
    expect(OFFICIAL_FILES).toEqual([]);
  });
});

describe("the first-launch question", () => {
  const ready = { loaded: true, answered: false, scanned: true, wanted: 10, onTable: false };
  it("shows once the answer and the folder are read, with no answer and a picture to fetch, and never on the table", () => {
    expect(officialAskShows(ready)).toBe(true);
    for (const change of [{ loaded: false }, { answered: true }, { scanned: false }, { wanted: 0 }, { onTable: true }]) expect(officialAskShows({ ...ready, ...change }), JSON.stringify(change)).toBe(false);
  });

  it("gives the size, advises Wi-Fi only for a large download, and says the run's share", () => {
    expect(askSentence(1100 * 1024 * 1024)).toContain("(1.1 GB, so Wi-Fi is best)");
    expect(askSentence(12 * 1024 * 1024)).toContain("(12 MB)");
    expect(askSentence(1000)).toContain("(under 1 MB)");
    expect(runLine(0, 0, false)).toBe("Downloading 0%");
    expect(runLine(999, 1000, false)).toBe("Downloading 99%");
    expect(runLine(400, 1000, false, true)).toBe("Download stopped at 40%");
    expect(runLine(1000, 1000, true)).toBe("Card pictures downloaded.");
    expect(askSentence(1100 * 1024 * 1024, TABLES.it)).toContain("(1,1 GB, meglio con il Wi-Fi)");
    expect(askSentence(1000, TABLES.it)).toContain("(meno di 1 MB)");
    expect(runLine(400, 1000, false, true, TABLES.it)).toBe("Download interrotto al 40%");
  });

  it("reads a stored answer, and anything else as none", () => {
    expect(parseAnswer({ answer: "download" })).toBe("download");
    expect(parseAnswer({ answer: "later" })).toBe("later");
    for (const odd of [null, undefined, 1, "download", {}, { answer: "yes" }, { answer: null }]) expect(parseAnswer(odd)).toBeNull();
  });
});
