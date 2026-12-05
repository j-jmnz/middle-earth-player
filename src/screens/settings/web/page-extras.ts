// What the web's and the desktop's Settings page adds to a category's page (page.canvaskit.tsx), pure so a test reads it: the fit row ends Look on every web client, a touch browser included
// (its table is fitted to a large window too), and the Keyboard section ends Playing on a computer, which a phone or a tablet in the web app is not (no keys to set).
export type PageExtra = "fit" | "keyboard";

export function pageExtra(categoryId: string, computer: boolean): PageExtra | null {
  if (categoryId === "look") return "fit";
  return categoryId === "playing" && computer ? "keyboard" : null;
}
