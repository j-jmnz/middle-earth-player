// The web's "Click" for the phone's "Tap" (click-words.ts).
import { afterEach, describe, expect, it, vi } from "vitest";

import { clickChildren, clickWords } from "./click-words.ts";

describe("clickWords", () => {
  it("words the instructions of the table's tray and the spotlight for a mouse", () => {
    expect(clickWords("Tap a glowing card to play it, or drag it.")).toBe("Click or drag a glowing card to play.");
    expect(clickWords("Tap a glowing card to play it, or drag it.").length).toBeLessThanOrEqual(38);
    expect(clickWords("Tap again: planning ends")).toBe("Click again: planning ends");
    expect(clickWords("X is what you pay. Tap a hero to take one resource from its pool.")).toBe("X is what you pay. Click a hero to take one resource from its pool.");
    expect(clickWords("A replay of each attack that deals or blocks damage. Tap to skip.")).toBe("A replay of each attack that deals or blocks damage. Click to skip.");
    expect(clickWords("Setup · tap to see the card")).toBe("Setup · click to see the card");
    expect(clickWords("When tapped")).toBe("When clicked");
  });

  it("words a double tap as a click, a hold as a right click and a tap-or-swipe as a click", () => {
    expect(clickWords("Double tap to show the card")).toBe("Click to show the card");
    expect(clickWords("double tap to open")).toBe("click to open");
    expect(clickWords("Hold a card to read it.")).toBe("Right-click a card to read it.");
    expect(clickWords("When tapped keeps it until you tap or swipe it, or the next one replaces it.")).toBe("When clicked keeps it until you click it, or the next one replaces it.");
    expect(clickChildren("Hold a card to read it.")).toBe("Right-click a card to read it.");
  });

  it("leaves other words alone", () => {
    expect(clickWords("Tapestry of the tapering Tapir")).toBe("Tapestry of the tapering Tapir");
    expect(clickWords("Exhaust a hero")).toBe("Exhaust a hero");
  });
});

describe("clickWords in Italian", () => {
  it("words the instructions for a mouse: Tocca is Clicca, a hold is a right click, one tap is one click", () => {
    expect(clickWords("Tocca di nuovo: la pianificazione finisce", "it")).toBe("Clicca di nuovo: la pianificazione finisce");
    expect(clickWords("Tocca un eroe per prendere una risorsa dalla sua riserva.", "it")).toBe("Clicca un eroe per prendere una risorsa dalla sua riserva.");
    expect(clickWords("Tocca una carta luminosa per giocarla, o trascinala.", "it")).toBe("Clicca o trascina una carta luminosa.");
    expect(clickWords("Tocca una carta luminosa per giocarla, o trascinala.", "it").length).toBeLessThanOrEqual(38);
    expect(clickWords("solo quando tocchi Scarica", "it")).toBe("solo quando clicchi Scarica");
    expect(clickWords("Aspetta un tocco", "it")).toBe("Aspetta un clic");
    expect(clickWords("Un tocco", "it")).toBe("Un clic");
    expect(clickWords("chiedono un secondo tocco", "it")).toBe("chiedono un secondo clic");
    expect(clickWords("Doppio tocco per mostrare la carta", "it")).toBe("Clic per mostrare la carta");
    expect(clickWords("Tieni premuto per leggerla.", "it")).toBe("Clic destro per leggerla.");
    expect(clickWords("Tieni premuto sull'indirizzo per copiarlo", "it")).toBe("Clic destro sull'indirizzo per copiarlo");
  });

  it("leaves the touch settings, a key to hold and the English words alone", () => {
    expect(clickWords("Impostazioni per vista, tocco e movimento.", "it")).toBe("Impostazioni per vista, tocco e movimento.");
    expect(clickWords("Tieni premuto Alt (Opzione su Mac)", "it")).toBe("Tieni premuto Alt (Opzione su Mac)");
    expect(clickWords("Tap again: planning ends", "it")).toBe("Tap again: planning ends");
    expect(clickWords("Tocca di nuovo")).toBe("Tocca di nuovo");
    expect(clickChildren("Tocca di nuovo", "it")).toBe("Clicca di nuovo");
  });
});

describe("clickWords in Spanish and German", () => {
  it("words the Spanish instructions for a mouse: Toca is Haz clic en, a hold on a card is a right click, one tap is one click", () => {
    expect(clickWords("Toca de nuevo: termina la planificación", "es")).toBe("Haz clic de nuevo: termina la planificación");
    expect(clickWords("Toca un Héroe para tomar un recurso de su reserva.", "es")).toBe("Haz clic en un Héroe para tomar un recurso de su reserva.");
    expect(clickWords("Toca para saltar", "es")).toBe("Haz clic para saltar");
    expect(clickWords("Si ya usaste Google antes, toca Añadir.", "es")).toBe("Si ya usaste Google antes, haz clic en Añadir.");
    expect(clickWords("Toca una carta resplandeciente para jugarla, o arrástrala.", "es")).toBe("Haz clic o arrastra una carta resplandeciente.");
    expect(clickWords("hasta que toques Descargar", "es")).toBe("hasta que hagas clic en Descargar");
    expect(clickWords("solo al tocar Descargar", "es")).toBe("solo al hacer clic en Descargar");
    expect(clickWords("Mantén pulsada una carta para leerla.", "es")).toBe("Haz clic derecho en una carta para leerla.");
    expect(clickWords("Esperar un toque", "es")).toBe("Esperar un clic");
    expect(clickWords("piden un segundo toque", "es")).toBe("piden un segundo clic");
    expect(clickWords("Toca la carta de nuevo para usar su otra habilidad.", "es")).toBe("Haz clic en la carta de nuevo para usar su otra habilidad.");
    expect(clickWords("Toca de nuevo la carta.", "es")).toBe("Haz clic en de nuevo la carta.");
    expect(clickWords("Toca de nuevo para saltar", "es")).toBe("Haz clic de nuevo para saltar");
  });

  it("words the German instructions for a mouse: Tippe is Klicke, a hold on a card is a right click, one tap is one click", () => {
    expect(clickWords("Noch einmal tippen: Planung endet", "de")).toBe("Noch einmal klicken: Planung endet");
    expect(clickWords("Tippe auf einen Helden, um einen Ressourcenmarker zu nehmen.", "de")).toBe("Klicke auf einen Helden, um einen Ressourcenmarker zu nehmen.");
    expect(clickWords("bis du auf „Herunterladen“ tippst", "de")).toBe("bis du auf „Herunterladen“ klickst");
    expect(clickWords("Tippe auf eine leuchtende Karte, um sie zu spielen, oder ziehe sie.", "de")).toBe("Klicke oder ziehe eine leuchtende Karte.");
    expect(clickWords("Halte eine Karte gedrückt, um sie zu lesen.", "de")).toBe("Rechtsklicke eine Karte, um sie zu lesen.");
    expect(clickWords("Auf Tipp warten", "de")).toBe("Auf Klick warten");
    expect(clickWords("verlangen einen zweiten Tipp", "de")).toBe("verlangen einen zweiten Klick");
    expect(clickWords("bis es getippt wird", "de")).toBe("bis es geklickt wird");
  });

  it("leaves a hint, a hold on other things and the touch settings alone", () => {
    expect(clickWords("Einstellungen zum Sehen, Berühren und zur Bewegung.", "de")).toBe("Einstellungen zum Sehen, Berühren und zur Bewegung.");
    expect(clickWords("Tipp: Spiele zuerst Verbündete", "de")).toBe("Tipp: Spiele zuerst Verbündete");
    expect(clickWords("Halte die Adresse gedrückt, um sie zu kopieren.", "de")).toBe("Halte die Adresse gedrückt, um sie zu kopieren.");
    expect(clickWords("Mantén pulsado un mensaje para denunciarlo.", "es")).toBe("Mantén pulsado un mensaje para denunciarlo.");
    expect(clickWords("Ajustes para ver, tocar y el movimiento.", "es")).toBe("Ajustes para ver, tocar y el movimiento.");
  });
});

describe("clickWords in French and Portuguese", () => {
  it("words the French instructions for a mouse: Touchez is Cliquez sur, or Cliquez alone before again, to and twice", () => {
    expect(clickWords("Touchez à nouveau pour passer", "fr")).toBe("Cliquez à nouveau pour passer");
    expect(clickWords("Touchez pour ignorer", "fr")).toBe("Cliquez pour ignorer");
    expect(clickWords("Touchez un héros pour prendre une ressource.", "fr")).toBe("Cliquez sur un héros pour prendre une ressource.");
    expect(clickWords("quand vous touchez Télécharger", "fr")).toBe("quand vous cliquez sur Télécharger");
    expect(clickWords("Maintenez l’appui sur une carte pour la lire.", "fr")).toBe("Faites un clic droit sur une carte pour la lire.");
    expect(clickWords("Un appui", "fr")).toBe("Un clic");
    expect(clickChildren("Touchez pour ignorer", "fr")).toBe("Cliquez pour ignorer");
  });

  it("words the Portuguese instructions for a mouse: Toque is Clique, tocar is clicar, a hold on a card is a right click", () => {
    expect(clickWords("Toque de novo para passar", "pt")).toBe("Clique de novo para passar");
    expect(clickWords("Toque em um herói para pegar um recurso.", "pt")).toBe("Clique em um herói para pegar um recurso.");
    expect(clickWords("só ao tocar em Baixar", "pt")).toBe("só ao clicar em Baixar");
    expect(clickWords("Segure uma carta para ler.", "pt")).toBe("Clique com o botão direito em uma carta para ler.");
    expect(clickWords("Um toque", "pt")).toBe("Um clique");
    expect(clickChildren("Você tocou em Baixar", "pt")).toBe("Você clicou em Baixar");
  });
});

describe("clickChildren", () => {
  it("words each string of a list of children and returns the same list when nothing changed", () => {
    expect(clickChildren(["Tap ", "Aragorn"])).toEqual(["Click ", "Aragorn"]);
    const same = ["Aragorn", "Gimli"];
    expect(clickChildren(same)).toBe(same);
    expect(clickChildren(null)).toBeNull();
    expect(clickChildren(3)).toBe(3);
  });
});

describe("clickChildren on a touch screen", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  const wording = async (webApp: boolean, coarse: boolean, desktop = false, anyCoarse = false) => {
    vi.resetModules();
    vi.unstubAllEnvs();
    if (webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    if (desktop) vi.stubEnv("EXPO_PUBLIC_DESKTOP", "1");
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: (query === "(pointer: coarse)" && coarse) || (query === "(any-pointer: coarse)" && anyCoarse) }));
    return (await import("./click-words.ts")).clickChildren("Tap to skip");
  };

  it("keeps Tap where the main pointer is a finger, in the web app only", async () => {
    expect(await wording(true, true)).toBe("Tap to skip");
    expect(await wording(true, false)).toBe("Click to skip");
    expect(await wording(false, true)).toBe("Click to skip");
  });

  it("keeps Tap on the desktop where the computer has a touchscreen, whatever its main pointer", async () => {
    expect(await wording(false, false, true, true)).toBe("Tap to skip");
    expect(await wording(false, false, true, false)).toBe("Click to skip");
    expect(await wording(false, false, false, true)).toBe("Click to skip");
  });
});
