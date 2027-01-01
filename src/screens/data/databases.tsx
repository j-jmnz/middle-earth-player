import { createContext, useContext, useEffect, type ReactNode } from "react";

import { cardWordsSource } from "../../play/cards/spanish/card-words";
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
  // The card page and the large view read a card's Spanish words through this (card-words.ts).
  useEffect(() => cardWordsSource.setState({ read: cardWordsReader(databases.catalog) }), [databases]);
  return <DatabaseContext.Provider value={databases}>{children}</DatabaseContext.Provider>;
}

export function useDatabases(): AppDatabases {
  const databases = useContext(DatabaseContext);
  if (!databases) {
    throw new Error("Databases are not open");
  }
  return databases;
}
