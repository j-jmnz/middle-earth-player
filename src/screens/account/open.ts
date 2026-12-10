// How each client opens the sign-in address (io.ts, `open`), as small functions over what the client does, so a test passes fakes (open.test.ts). The clients' real ios are device-io.ts and device-io.native.ts.

/** The web app's opener: what the database holds is in storage first (the web app keeps its saves in memory, memory-databases.ts), then the tab goes. */
export const openAfterSaving = (save: () => Promise<void>, go: (url: string) => Promise<void>) => async (url: string): Promise<void> => {
  await save();
  await go(url);
};

/** The desktop's and the phone's opener: a window the desktop shell sends to the system browser (desktop/main.ts, `setWindowOpenHandler`, which allows the sign-in address and nothing else on the host), or the phone's `Linking.openURL`. Never a web view inside the app: Google refuses those. */
export const openInSystemBrowser = (opener: (url: string) => unknown) => async (url: string): Promise<void> => {
  await opener(url);
};
