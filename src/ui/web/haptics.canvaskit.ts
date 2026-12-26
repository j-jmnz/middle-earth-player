// The haptics on the web and the desktop (src/ui/haptics.ts is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only): the phone's tick, and the same one on the
// gamepad in use (gamepad/pad-rumble.ts). A page without a pad does what it did.
import * as phone from "../haptics";
import { rumbleFor } from "./gamepad/pad-rumble.ts";

export function tickArmed(): void {
  phone.tickArmed();
  rumbleFor("armed");
}

export function tickSent(): void {
  phone.tickSent();
  rumbleFor("sent");
}

export function tickRefused(): void {
  phone.tickRefused();
  rumbleFor("refused");
}

export function tickLand(): void {
  phone.tickLand();
  rumbleFor("land");
}

export function tickToken(): void {
  phone.tickToken();
  rumbleFor("token");
}

export function tickImpact(): void {
  phone.tickImpact();
  rumbleFor("impact");
}

export function tickDecision(): void {
  phone.tickDecision();
  rumbleFor("decision");
}
