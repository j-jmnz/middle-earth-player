import { createContext, useContext, useEffect, type ReactNode } from "react";

import { cardWordsSource } from "../../play/cards/spanish/card-words";
import { cardNamesSource } from "../../play/cards/spanish/card-names";
import { spanishNamesOf, spanishWordsOf } from "./spanish/card-names";
import { cardWordsReader } from "./spanish/card-words";
import type { AppDatabases } from "./open-databases";

const DatabaseContext = createContext<AppDatabases | null>(null);

export function DatabaseProvider({
  databases,
  children,
}: {
  databases: AppDatabases;
  children: ReactNode;
}) {
  // The card page and the large view read a card's Spanish words through this (card-words.ts), and the lists and the search theirs (card-names.ts).
  useEffect(() => {
    cardWordsSource.setState({ read: cardWordsReader(databases.catalog) });
    cardNamesSource.setState({ names: () => spanishNamesOf(databases.catalog), words: () => spanishWordsOf(databases.catalog) });
  }, [databases]);
  return <DatabaseContext.Provider value={databases}>{children}</DatabaseContext.Provider>;
}

export function useDatabases(): AppDatabases {
  const databases = useContext(DatabaseContext);
  if (!databases) {
    throw new Error("Databases are not open");
  }
  return databases;
}
