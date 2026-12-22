// The boxes the Scenarios tab lists, each with the scenarios the app can deal, and the side (Official or Fan-made) in force. The tab draws them,
// and the scenario picker behind Open a table offers the same ones (docs/design-system.md, Online play, The front door).
import { isPlayable } from "../../campaign/playable";
import { hasFanMadeBox, listedBoxes, publisherOfCampaign } from "../data/campaign-data";
import { fanMadeShown, publisherName, publisherShortName, type Source } from "../data/fan-made";
import { scenariosSource } from "../data/source-view";

/** The side the tab lists: the Official / Fan-made control's, where the build has a fan-made box and the app offers it (fanMadeShown); else only the official side. */
export function useScenarioSource(): { sourced: boolean; source: Source } {
  const sourced = fanMadeShown() && hasFanMadeBox();
  const picked = scenariosSource.useValue();
  return { sourced, source: sourced ? picked : "Official" };
}

/** What a search also finds a fan-made box by: its source's names. */
export function sourceWords(publisher: string | undefined): string | undefined {
  return publisher ? `${publisherShortName(publisher)} ${publisherName(publisher)}` : undefined;
}

/** The side's boxes with something to deal, in the tab's order; a box with nothing playable is left out. */
export function playableBoxes(source: Source) {
  return listedBoxes(source).flatMap((box) => {
    const playable = box.scenarios.flatMap((id, index) => (isPlayable(id) ? [{ id, number: index + 1 }] : []));
    const publisher = publisherOfCampaign(box.campaignId) ?? undefined;
    return playable.length > 0 ? [{ box: { ...box, publisher, find: sourceWords(publisher) }, playable }] : [];
  });
}
