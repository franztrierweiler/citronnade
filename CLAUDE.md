# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Projet

Citronnade : jeu 100 % JavaScript de gestion d'une boutique de vente de citronnades.
Inspiré du programme « Citronnade » publié dans la revue Hebdogiciel en 1985 (catégorie Exelvision EXL100).

## État du dépôt

V1 jouable : un été complet dans le navigateur (JavaScript sans bibliothèque ni build, modules ES chargés par `index.html`), tests avec `node --test`, aucune dépendance npm.

## Version

`src/version.js` : constante `VERSION` (actuellement `'V3.1'`), seule source du numéro affiché sur l'écran titre.

## Architecture

- `src/sim/` : règles du jeu, pures et testées sous Node (météo, demande, stocks, journée minute par minute `day.js`, état de la partie `game.js`, conseil `advisor.js`, profils automatiques `strategies.js`). V2 : événements de l'été annoncés la veille (`events.js`), Jour spécial (`special.js`), défis (`challenges.js`), actions suggérées (`suggest.js`), jours gris et invitations (`grey.js`) ; affluence selon l'heure (`HOUR_CROWD`, `demand.js`).
- `src/flow.js` : enchaînement d'une journée sur l'état (matin, prix changé en cours de journée, barre de suivi, soir) ; `src/clock.js` : horloge de jeu (5 minutes par journée, pas de temps plafonné).
- `src/render/` : scène 3D de la digue (`scene.js`, `stands.js`) et animations (`anims.js`, `anims-art.js`), qui lisent la chronologie calculée d'avance par `simulateDay`. Depuis la V1.1 : netteté à la densité de l'écran (`dpr.js`, plafonnée à 2, repère interne 960×540), état de la mer du jour (`sea.js`) et sa couche animée par image, masquée par le décor (`sea-layer.js`), cirés et bottes sous la pluie (`people.js`), gestes de Camille planifiés d'après la chronologie, repas de midi compris (`gestures.js`) et sprite à bras articulés (`camille.js`), camion 3D de M. Ranvel et rampe d'accès en pavés au bord de l'image, côté ville (`truck.js`), camionnette de colis Colibri en 3D, logo et chauffeur peints dans le plan du flanc et du pare-brise (`colibri.js`), jardinières fleuries à la place des caisses grises du décor (`planter.js`), tour en skate de Camille dans les creux des beaux jours, avec skate et casque posés devant le stand (`skate.js`, stand fermé en `{hold:true}` : le client attend son retour). Matériel emporté chaque soir : Camille arrive avant 9 h en tirant sa remorque, installe le stand par étapes, le range le soir et repart avec ; emplacement vide la nuit (`setup.js`, trajets dans `skate.js`, ouverture inchangée). V2 : vue drone (`drone-view.js`, `camera.js`) rendue par un moteur rapide (`fly-render.js`) sur une liste de vol pré-calculée par trajet (`fly-list.js`), décor détaillé à niveaux de détail en vol (`decor.js`), Villers par îlots à niveaux de détail, plaine plate sur 800 m derrière la digue puis colline et église au fond (`town.js`), casino à rotonde et dôme en face du stand (`casino.js`), manoir normand à colombages (`manoir.js`), outils de maillage communs (`mesh-kit.js`), Vaches Noires et côte est jusqu'à Trouville (`coast.js`), bout est de la digue avec cale de mise à l'eau et pétanque (`east.js`, `east-art.js`), motards (`bikers.js`), remarques des passants (`remarks.js`) et répliques variées (`phrases.js`).
- V3 : registre des modules d'animation (`src/render/registry.js`, API en tête du fichier) ; un module s'ajoute par une ligne d'import dans `src/render/modules.js` (plan, dessin, décor, sons, vol du drone, interface), et ses effets sur la vente par `registerDayEffect` (`src/sim/effects.js`, liste `src/sim/modules.js`) ; motards migrés. Visites de groupe : chaque animation où l'on commande des verres est une vente réelle planifiée par `src/sim/groups.js` (événement 'group' de la chronologie), que l'animation lit par `src/render/group-sale.js`. Modules V3 : drone de livraison (`delivery-drone.js`, règles `src/sim/drone.js`), aéronavale (`navy.js`), 14 juillet (`bastille.js` : Patrouille de 13 h à 16 h 30, photos plein écran, Rafale, A400M `a400m-art.js`), répétition de la Patrouille le 13 et séquence cockpit en 2D (`paf13.js`, `paf13-art.js`), équipe de télévision du 13 et du 14 : camion régie, caméras, interview de Camille, reportage du matin (`tv13.js`, dessins 2D `fete-art.js`), événements de plage et de la ville (`events-beach.js`, `events-town.js`), marée et incidents (`tides.js`, `incidents.js`), chevaux du matin (`horses.js`), plaque « Villers-sur-Mer » sur un réverbère (`town-sign.js`), outils de dessin des affiches et panneaux : papier, colliers, texte ajusté et découpé par `src/lecture.js` (`sign-art.js`), catalogue (`catalog-clients.js`, `catalog-life.js`, `catalog-weather.js`, `catalog-beach.js`) ; gros plans en 2D d'un geste du moment, plein cadre 1,6 s (`closeups.js`, dessins `closeups-art.js`, crochet `busy` des hooks) ; plafond des animations par priorité et appareil lent (`density.js`) ; premier plan (muret, cabines, bancs) recollé par-dessus la plage animée dans la vue de jeu (`front-layer.js`) ; durée de lecture des bulles (facteur `READ_SLOW`) et découpage des lignes sans ponctuation rejetée (`src/lecture.js`) ; banc de mesure du rendu (`tools/bench.html`).
- `src/ui/` : interface DOM (barre de suivi et ardoise, téléphone, panneaux du soir, bilan, magazine, bandeau d'arrivée d'un message `toasts.js`, explications du jour 1 et du premier soir `tour.js`, carnet `carnet.js`, Business Intelligence `bi.js`, messages du soir de Franz `franz.js`, journal du matin « Les Échos du business normand » : contenu `journal.js`, unes `journal-unes.js`, affichage `journal-view.js`, apporté par le marchand de journaux `src/render/newspaper.js`) ; mini-jeux dans `src/games/` (Scrooble, 7 familles, morpion) ; `src/save.js` : `localStorage` ; `src/audio.js` : bruitages Web Audio.
- `src/main.js` : boucle de jeu (phases de la journée, pause, avance rapide, parcours rapide).
- `src/engine/` : moteurs de rendu copiés de `cdc/maquettes/` (scripts classiques, globaux lus seulement dans `createScene`).
- `src/render/density.js` : plafond des animations dans le champ par image (événements, visiteurs, ambiance), de la file et de la foule des clients, et réduction sur un appareil lent (détecté en continu : moyenne glissante des images/s et hystérésis, `nextSlow`).
- `test/` : tests `*.test.js` ; `tools/simulate-summer.js` : équilibrage par profils ; `tools/bench.html` : banc de mesure du rendu (jour et vol au choix, piloté par CDP) ; `cdc/` : cahier des charges et maquettes.

## Commandes

- `npm test` : tous les tests.
- `node --test test/<fichier>.test.js` : un seul fichier de test.
- `python -m http.server 8000` à la racine, puis ouvrir `http://localhost:8000/index.html` (les modules ES ne se chargent pas en `file://`).
- `index.html?parcours=1` : bouton « Parcours rapide » sur l'écran titre (62 jours de 10 s, profil expert, sans sauvegarde), `&depuis=N` pour ne voir que la fin (jours précédents calculés sans affichage) ; `?seed=N` : graine d'une partie neuve.
- `node tools/simulate-summer.js` : étés simulés par profil de joueur (équilibrage).
