// Hermes has no Intl.PluralRules (hermes doc/IntlAPIs.md lists Collator, NumberFormat, DateTimeFormat and getCanonicalLocales only), and Lingui reads it to pick a plural form.
// This installs the formatjs one with the data of the six menu languages, before tables.ts makes the first I18n. Portuguese covers pt-BR.
import "@formatjs/intl-pluralrules/polyfill-force.js";
import "@formatjs/intl-pluralrules/locale-data/de.js";
import "@formatjs/intl-pluralrules/locale-data/en.js";
import "@formatjs/intl-pluralrules/locale-data/es.js";
import "@formatjs/intl-pluralrules/locale-data/fr.js";
import "@formatjs/intl-pluralrules/locale-data/it.js";
import "@formatjs/intl-pluralrules/locale-data/pt.js";
