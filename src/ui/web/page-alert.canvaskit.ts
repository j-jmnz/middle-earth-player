// react-native-web's Alert.alert does nothing; the browser's boxes, or a sheet of the page for a gamepad, answer it here (alert.ts), once, when the first screen
// that asks is evaluated. The web's copy of ../page-alert.ts: every screen that calls Alert.alert on the web and may be the first one opened imports that file.
import { Alert } from "react-native";

import { webAlert } from "./alert";
import { askOnPage } from "./page-ask-store";

Object.assign(Alert, { alert: webAlert(globalThis, askOnPage) });
