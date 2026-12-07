import { collectionSource } from "../data/source-view";

/** Opens the Collection on its Fan-made side: the line that says no fan-made set is on, or that a set is off, ends in a button that comes here. */
export function openFanMadeCollection(push: (href: "/collection") => void): void {
  collectionSource.set("Fan-made");
  push("/collection");
}
