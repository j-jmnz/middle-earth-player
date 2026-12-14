// "How games end" and "Threat" (docs/design-system.md, Profile): the causes of the lost games, in all and by quest, then the threat at the end and
// the closest escapes. A section with nothing to show is not drawn.
import type { Endings } from "../../../campaign/profile/endings";
import { scenarioName } from "../../data/campaign-data";
import { FactRow } from "../rows";
import { causeLine, escapeLine, lossWords, threatLine, threatWords } from "../words";
import { Block, Columns } from "./block";

const slug = (words: string): string => words.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function EndingsSections({ endings, wide }: { endings: Endings; wide: boolean }) {
  const { losses, threat, escapes } = endings;
  return (
    <>
      {losses.games > 0 ? (
        <Block id="endings" title="How games end">
          <Columns wide={wide}>
            {[
              ...losses.causes.map((one) => <FactRow key={`all:${one.cause}`} testID={`profile-endings-${slug(one.cause)}`} title={one.cause} figure={lossWords(one.games)} said={`${one.cause}, ${lossWords(one.games)}`} />),
              ...losses.byScenario.map((quest) => {
                const name = scenarioName(quest.scenarioId);
                const line = causeLine(quest.causes);
                return <FactRow key={quest.scenarioId} testID={`profile-endings-quest-${quest.scenarioId}`} title={name} figure={lossWords(quest.games)} line={line} said={`${name}, ${lossWords(quest.games)}, ${line}`} />;
              }),
            ]}
          </Columns>
        </Block>
      ) : null}
      {threat || escapes.length > 0 ? (
        <Block id="threat" title="Threat">
          <Columns wide={wide}>
            {[
              ...(threat ? [<FactRow key="average" testID="profile-threat-average" title="Threat at the end" figure={threatWords(threat.average)} line={threatLine(threat.games)} said={`Threat at the end, ${threatWords(threat.average)}, ${threatLine(threat.games)}`} />] : []),
              ...escapes.map((escape) => {
                const name = scenarioName(escape.scenarioId);
                const line = escapeLine(escape.rounds, escape.endedAt);
                return <FactRow key={escape.runId} testID={`profile-threat-escape-${escape.runId}`} title={`Close call: ${name}`} figure={`Threat ${escape.threat}`} line={line} said={`Close call, ${name}, won at threat ${escape.threat}${line ? `, ${line}` : ""}`} />;
              }),
            ]}
          </Columns>
        </Block>
      ) : null}
    </>
  );
}
