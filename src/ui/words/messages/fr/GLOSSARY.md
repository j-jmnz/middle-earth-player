# French menu glossary

The terms every area of the French menus says the same way (`src/ui/words/messages/fr/*.po`); a new French message uses them. English is the source locale (`src/ui/words/messages/en`).

## House rules

The edition is French of France, as Edge (the first printings) and Asmodee France (the revised core set) print it; a game term below is the printed one, and a menu term follows Android and iOS in France.
Register: vous, never tu. A button is an infinitive (Enregistrer, Télécharger, Se déconnecter); a sentence to the player uses vous (Touchez, Choisissez, Vous avez).
Sentence case in titles and buttons. Capitals keep their accents (À, É, Œ).
The space before : ; ? ! and inside « … » is the no-break space U+00A0, never a plain one: the menu faces (`assets/fonts`) have no glyph for the narrow U+202F. The app's own quotes are « … »; a quote from a card keeps its printed marks. The apostrophe is always ’, never ', which ICU reads as an escape.
Card types, stats, zones and phases are lowercase (un héros, la zone de cheminement, la phase de quête) and take a capital only after "carte" (carte Héros, carte Quête); a sphere and a game mode keep theirs (Énergie, mode Facile).
The names of heroes, cards, scenarios, campaigns and boxes stay English, as the data gives them; Response, Forced, Shadow and Action (printed on a card) stay English inside a sentence. A name may start with a vowel, so no de, que or le before a {name}: "Retirer {name}", "Partie : {name}".
Tap is Touchez, in one of two forms, so a mouse can say Cliquez by a plain swap. With an object: "Touchez une carte pour la lire", "Touchez {label} à nouveau" (Touchez becomes Cliquez sur). With none, directly before à nouveau, pour or deux fois: "Touchez à nouveau : ...", "Touchez pour ignorer" (Touchez becomes Cliquez). Never Touchez-la, never Appuyez. The noun is appui (Un appui, deuxième appui), which becomes clic. Hold is "Maintenez l’appui sur une carte pour la lire" (a mouse: Faites un clic droit sur).

## Game terms

campaign = campagne; scenario = scénario; quest = quête; quest card / deck = carte Quête / deck de quête; Stage (of a quest) = étape; Side A / B = face A / B; deck = deck; player deck = deck de joueur;
encounter deck = deck de rencontre; discard pile = pile de défausse; hero = héros; ally = allié; attachment = attachement (verb attacher); event = événement; enemy = ennemi; location = lieu (pl. lieux); active location = lieu actif;
objective = objectif; treachery = traîtrise; side quest = quête annexe; threat = menace (niveau de menace); starting threat = menace de départ; willpower = volonté; attack = attaque; defense = défense; hit points = points de vie;
resource = ressource; resource pool = réserve de ressources; tokens = marqueurs (de ressource, de dégâts, de progression); quest points = points de quête; victory points = points de victoire (short: pts de victoire; PV reads as points de vie); engagement cost = coût d’engagement; cost = coût;
sphere = sphère (Commandement, Tactique, Énergie, Connaissance, neutre); Fellowship (the sphere and the group of heroes) = Communauté; round = tour; phase = phase; the phases = ressource, organisation, quête, voyage, rencontre, combat, restauration ("phase d’organisation");
staging area = zone de cheminement; play area = zone de jeu (a player's), aire de jeu (the whole table); victory display = pile de victoire; Setup = mise en place; Setup card = carte Mise en place; first player = premier joueur; Seat = joueur;
commit = engager (engager des personnages dans la quête); exhaust / ready = incliner / redresser; engage = engager (un ennemi); engagement check = test d’engagement; discard = défausser; draw = piocher; hand = main; shadow card = carte Ombre; set aside = mises de côté; out of play = hors jeu;
keyword = mot-clé (pl. mots-clés); trait = trait; unique = unique; Easy mode = mode Facile; Nightmare = Cauchemar; campaign log = journal de campagne; campaign card = carte Campagne; boon / burden = avantage / fardeau; fallen heroes = héros morts; Resolution = résolution.
True solo = En solo; Two-handed = À deux mains; Standalone (a game outside a campaign) = indépendant (scénario indépendant); playthrough (a started campaign) = campagne en cours; game (a played game) = partie; Deal (a scenario) = Distribuer; Path = parcours; Table = table.
Rules booklet = livret de règles (pl. livrets de règles); Learn to Play = Livret d’apprentissage; Rules Reference = Guide de référence; pack = extension; cycle = cycle; side deck = deck annexe (the mark on a card: Annexe); pool = réserve; loot = butin; Treasures = trésors.
The traits Adaptation and Ring-bearer, the words boon / burden as a card's trait, Campaign Pool and the sheet's own headings (Pool, XP, Treasures, Beldis, Burden, Life, Pursuit) stay English where the Italian menus keep them English.

## Menu terms

Settings = Réglages; Storage = Stockage; Collection = Collection; save (a saved game) = sauvegarde; save (verb) = Enregistrer; backup = copie de secours; restore = Restaurer; download = Télécharger (noun téléchargement); upload = Envoyer;
remove = Retirer (from a list) / Supprimer (a file); delete = Supprimer; sign in / sign out = Se connecter / Se déconnecter; online save = sauvegarde en ligne; sync = synchronisation; pause = Mettre en pause; resume = Reprendre; picture (a card's) = image;
Back = Retour; Cancel = Annuler; Done = Terminé; Undo = Défaire (never Annuler); Confirm = Confirmer; Share = Partager; Skip to = Aller à; skip (a replay) = Ignorer; Pass = Passer; Resign = Abandonner; Spend = Dépenser; Replay = Rejouer; Log (this round's) = Journal; Pauses = Pauses;
Look (the card's) = Aspect; Size = Taille; Post and Story (the card sizes) stay English; History = Historique; feats = exploits; achievement = succès; Stone / Silver / Gold = Pierre / Argent / Or; Slayer = Pourfendeur; Kindred = Peuples;
Earned / Not earned = Obtenu / Non obtenu; Victory / Defeat = Victoire / Défaite; The end = Fin; Score = Score; tab = onglet; Home Screen = écran d’accueil; this device / this computer = cet appareil / cet ordinateur;
a speed is rapide / normale / lente; Auto stays Auto; on / off in a choice are Oui / Non; Coming soon = Bientôt; Previous / Next = Précédent / Suivant; Zoom out / in = Zoom arrière / avant; fold / unfold = replier / déplier;
Source (Official / Fan-made) = Source (Officiel / Fan-made); release = version; fan-made = fan-made; app = appli (never application); briefing = Briefing; online = en ligne;
seat (a place at an online table) = place; feedback (haptics) = vibration (never réponse); drop = omettre (never défausser); owned = avoir (never obtenu).
Spoken lines (accessibility labels and hints): Back to X = Retour à X; Show card = Afficher la carte; Hold to = Maintenir pour ...; Tap again = Touchez à nouveau; Opens ... = Ouvre ...; Closes ... = Ferme ....

## Sources

Règles du jeu (Edge, 2011): https://cdn.1j1ju.com/medias/d4/a1/59-le-seigneur-des-anneaux-le-jeu-de-cartes-regle.pdf
Les Cavaliers Noirs (campaign mode, the Fellowship sphere, Edge, 2013): https://cdn.1j1ju.com/medias/86/b6/e2-le-seigneur-des-anneaux-le-jeu-de-cartes-les-cavaliers-noirs-regle.pdf
Le Royaume Perdu (side quests, victory display): https://cdn.1j1ju.com/medias/56/b8/8e-le-seigneur-des-anneaux-le-jeu-de-cartes-le-royaume-perdu-regle.pdf
Le Hobbit : Au Seuil de la Porte (treasures): https://cdn.1j1ju.com/medias/d8/2d/ee-le-seigneur-des-anneaux-le-jeu-de-cartes-le-hobbit-au-seuil-de-la-porte-regle.pdf
Ered Mithrin (Nightmare, cycle): https://cdn.1j1ju.com/medias/ed/13/a4-le-seigneur-des-anneaux-le-jeu-de-cartes-cycle-08-ered-mithrin-regle.pdf
Mode Facile: https://cdn.1j1ju.com/medias/f2/ed/8a-le-seigneur-des-anneaux-le-jeu-de-cartes-mode-facile.pdf
Contents of the revised core set (a shop page: its two booklets' names; its rules are not online): https://www.espritjeu.com/jeux-de-strategie/le-seigneur-des-anneaux-jeu-de-cartes.html
Shortened to fit: "coût" and "test d’engagement au combat", "tour de jeu". A term with no printed source (Setup card, side deck, loot, two-handed, achievement, the feats, every button) is an agent recommendation from Android and iOS in France.
