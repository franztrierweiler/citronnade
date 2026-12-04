# Citronnade V2 — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** livrer la V2 du § 21 du CDC : vue drone, actions suggérées, événements du calendrier annoncés la veille, Jour spécial, jours gris et mini-jeux (Scrooble, 7 familles, morpion), Business Intelligence, carnet et défis de fin d'été, autres bruitages.

**Architecture :** chaque fonctionnalité a son module pur testé sous Node (`src/sim/…`) et, s'il le faut, son module d'interface (`src/ui/…`) ou de rendu (`src/render/…`). La vague A écrit ces modules en parallèle, chacun dans son worktree, sans toucher à `src/main.js` (sauf A10). La vague B les branche dans la boucle de jeu. La vague C cale l'équilibre, puis relit l'ensemble.

**Tech Stack :** JavaScript ES modules sans bibliothèque ni build, canvas 2D, Web Audio, `node --test`.

**Spec :** `cdc/cahier-des-charges.md` (§ 4, 5, 9, 13, 16, 18, 21), annexes `cdc/animations-passants.md` (n° 258 à 267) et `cdc/repliques.md`.

**Branche :** `v2` (partie de `main` en V1.2, avec les spécifications de `cdc` fusionnées). Chaque agent de vague part d'un worktree : `git reset --hard <tête de v2 donnée dans la consigne>`, port de serveur propre (8150 + n° de tâche), un seul Edge headless à la fois par agent (`timeout 90`, `--user-data-dir` neuf), jamais `taskkill` sur Edge.

## Global Constraints

- Aucune dépendance, aucun build ; `src/engine/` n'est jamais modifié.
- Textes pour un enfant de 8 ans : bulles de 2 lignes au plus (`BUBBLE_MAX` = 42 caractères par ligne), messages de l'oncle Franz de 3 lignes au plus.
- Aucune vraie marque : « Scrooble » a son propre logo ; 7 familles et jeu de plateau sans marque.
- Appareil cible : tablette récente, 30 images par seconde ; le décor n'est re-rendu qu'au plus une fois par changement de lumière (sauf pendant la vue drone, A10).
- Le parcours rapide (`?parcours=1`) ne touche jamais la sauvegarde du joueur, et ne lance ni mini-jeu ni invitation.
- Contrat de la journée inchangé : `openDay` simule le matin, `anims.plan` avant la remise à zéro de la commande ; tout changement en cours de journée re-simule la journée entière depuis l'état du matin (`simulateDay` + options), comme le changement de prix.
- Une partie V1.2 sauvegardée se charge en V2 : les nouveaux champs ont une valeur par défaut (`migrate` dans `src/save.js`).
- Messages, commits et commentaires en français ; tests `test/<module>.test.js`.

## Review Focus

1. Partie V1.2 sauvegardée chargée en V2 : la partie reprend au même jour, sans planter (test dans A2).
2. Mini-jeu ouvert quand arrive 17 h, la fin de journée ou une éclaircie : la soirée attend la fin ou l'arrêt du mini-jeu, et rien ne se superpose (test dans B3).
3. Jour spécial choisi puis commande refusée faute d'argent : le Jour spécial reste cohérent (choisi ou non, jamais à moitié) (test dans A2).
4. Vue drone déclenchée pendant un plan rapproché, un panneau, une pause ou un mini-jeu : elle ne démarre pas, ou attend (test dans A10).
5. Événement annoncé la veille et parcours rapide : la demande du parcours suit les mêmes événements que la partie, à graine égale (test dans A1).

---

## Vague A — modules, en parallèle (10 agents)

### Task A1 : calendrier des événements

**Files :** Create `src/sim/events.js`, `test/events.test.js` ; Modify `src/sim/demand.js` (une ligne dans `potentialPerHour`), `src/sim/game.js` (seulement `deliveryMinuteFor`, signature inchangée).

**Interfaces :**
- Produces : `EVENTS` (tableau de `{id, n:number[], label, day, span, fixed, announce, demand, slots?, from, text}`) ; `summerEvents(seed) -> {day, ...event}[]` (mémoïsé par graine) ; `eventsOn(seed, day) -> event[]` ; `eventFactor(seed, day, slotIndex) -> number` ; `announcementsFor(seed, day) -> {from, lines:string[]}[]` (événements de `day + 1` à annoncer le soir de `day`) ; `deliveryByFor(state) -> 'ranvel' | 'grossiste'`.
- Consumes : `createRng`, `dateOfDay`, `DAYS`.

Décisions :
- Calendrier de référence : le tableau du § 9 (jours, numéros, sans annonce pour 219, 204, 205). Les événements `fixed` (J1, J4, J14, J46, J62) restent à leur date. Les autres sont mélangés dans leur semaine du lundi au dimanche, selon la graine, sans jamais deux grands événements le même jour.
- Effets sur la demande (multiplicateur des clients potentiels) **[Hypothèse]**, recalés en C1 :

| Événement | Effet |
|---|---|
| grands départs 223 | 0,9 |
| châteaux de sable 255 | 1,15 |
| joggeurs 213 | 1,05 |
| glacier concurrent 68 | 0,8 |
| beach-volley 224 | 1,2 |
| colonie 231 | 1,15 |
| 14 juillet | déjà au calendrier, × 1 ici |
| course à pied 170 | 1,2 |
| grève du train 207 | 0,95 (0,92 un samedi) |
| régates 236 | 1,1 |
| reportage 246 | × 1 ; réputation + 5 le lendemain |
| cerfs-volants 237 | 1,2 |
| primeur absent 209 | × 1 ; livraison 9 h 30 à 10 h 30 par la camionnette |
| NH90 220 | 1,1 |
| rappeur 210 | 0,9 |
| voitures anciennes 239 | 1,15 |
| Dickey 214 | 1,1 |
| tournage 240 | 1,1 |
| porte-avions 221 | 1,15 |
| braderie 171 | 1,3 |
| concert 232 | 1,25, tranche 2 seulement |
| visite de l'oncle Franz 71 | × 1 |
| 15 août | déjà au calendrier |
| cirque 211 | 1,05 |
| client célèbre 92 | 1,1 |
| concours de pêche 238 | 1,05 |
| grande marée 235 | 1,1 |
| panne du petit train 208 | 0,98 |
| nettoyage citoyen 242 | 1,05 |
| visite du maire 241 | × 1 ; réputation + 3 |
| course cycliste 245 | 1,2 |
| sans annonce (219, 204, 205) | 1,05 |

- Événements tirés au hasard (§ 9) : retard du primeur (repris de `deliveryMinuteFor`) ; coupure d'électricité 243 (TPE sans effet de 2 heures, tranche tirée) ; hausse annoncée du prix des citrons 228 (+30 % sur `supplierPrices` le surlendemain, annoncée la veille) ; jour de marché 230 (1,15 sur la tranche 0). Chacun au plus une fois dans l'été, sur un jour sans grand événement.
- Le texte d'annonce part de la réplique de `cdc/repliques.md` quand elle existe. Expéditeur : « Radio », « Journal » ou « Oncle Franz ».

- [ ] **Step 1 : tests** — `test/events.test.js` :
  - `fixes à leur date` : `eventsOn(s, 14)` contient l'id `14juillet` pour 5 graines.
  - `jamais deux grands le même jour` : pour 20 graines, chaque jour a au plus 1 événement non ambiant.
  - `au moins un par semaine` : vérifié pour 20 graines.
  - `même graine, même été` : `summerEvents(7)` est égal à lui-même ; `summerEvents(8)` diffère.
  - `annonce la veille` : pour tout événement `announce`, `announcementsFor(s, e.day - 1)` le contient ; 219, 204 et 205 ne sont jamais annoncés.
  - `effet sur la demande` : à `state` égal, `potentialPerHour` × `eventFactor` donne 0,95 un jour de grève hors samedi.
  - `messages courts` : `franzLines` est sans perte, et chaque ligne fait au plus 42 caractères.
- [ ] **Step 2 :** lancer `node --test test/events.test.js` ; échec attendu.
- [ ] **Step 3 :** écrire `events.js`, puis multiplier `potentialPerHour` par `eventFactor(state.seed, day, slotIndex)`. `deliveryMinuteFor` (toujours un nombre) rend une minute entre 30 et 90 le jour de 209, en plus du retard tiré ; `deliveryByFor` dit qui livre (la camionnette du grossiste le jour de 209).
- [ ] **Step 4 :** lancer `npm test` (tout vert) et `node tools/simulate-summer.js` ; noter dans le rapport le jour du triporteur pour le profil expert.
- [ ] **Step 5 :** commit « Calendrier des événements de l'été, annoncés la veille ».

### Task A2 : Jour spécial, visites, stand fermé, migration de la sauvegarde

**Files :** Create `src/sim/special.js`, `test/special.test.js` ; Modify `src/sim/day.js`, `src/sim/game.js`, `src/save.js`, `test/save.test.js`.

**Interfaces :**
- Produces :
  - `state.specialDays: number[]` ; `state.loyal: {who:'scrooble'|'familles'|'morpion', used:boolean}[]` ; `state.invites: {day:number, game:string, accepted:boolean}[]`.
  - `canPlanSpecial(state) -> {ok, bonus:boolean}`. Toujours autorisé ; `bonus` vaut false si la semaine (lundi à dimanche) du lendemain a déjà un Jour spécial.
  - `planSpecial(state, on:boolean) -> state` (pour `state.day + 1`).
  - `isSpecial(state, day) -> boolean`.
  - `specialComparison(history, day) -> {special, reference, delta} | null`.
  - `simulateDay(state, opts)` accepte en plus :
    - `opts.visits: {t, qty, who}[]` : acheteurs sûrs, servis s'il y a du stock, au prix du moment ;
    - `opts.closed: {from, to}[]` : stand fermé ; un client arrivé repart avec le motif `'away'`, sans baisse de réputation et sans compter dans `clientsLost`.
  - `report.special: boolean` ; `report.stockEnd: {lemonsKg, sugarKg, cups, iceKg}` (stock du soir avant pertes de la nuit).
  - `migrate(s) -> s` dans `save.js`, appelé par `loadGame` et `importGame` avant `validGame`.

Décisions :
- Jour spécial : le prix payé vaut le prix affiché × 0,7, arrondi au centime. Il compte dans `buys` et dans `report.revenue`. Les clients potentiels sont multipliés par 1,15 si `bonus`. La réputation monte de 2 le soir.
- `specialComparison` : jour non spécial le plus proche, de même classe de demande (`demandClass` de la tranche 1) et de température à ±3 °C (tranche 1) ; `delta` = bénéfice du jour − bénéfice de référence (recette − coûts).
- `migrate` ajoute `specialDays: []`, `loyal: []`, `invites: []` s'ils manquent. La version reste 2 ; `validGame` vérifie les trois tableaux.

- [ ] **Step 1 : tests** — `test/special.test.js` :
  - `prix bradé` : deux simulations à graine égale, l'une spéciale ; la recette par verre vaut × 0,7 (au centime près).
  - `bonus une fois par semaine` : deux Jours spéciaux la même semaine, le second avec `bonus: false`.
  - `comparaison` : sur un historique fabriqué, `delta` = bénéfice du jour spécial − bénéfice du jour comparable.
  - `visites servies` : `opts.visits = [{t:30, qty:3, who:'morpion'}]` donne 3 verres vendus de plus qu'à l'identique sans visite, si le stock le permet.
  - `stand fermé sans perte de réputation` : avec `closed: [{from:60, to:240}]`, aucune vente dans l'intervalle, `report.clientsLost` inchangé pour l'intervalle, réputation finale ≥ celle sans fermeture moins 0.
  - `commande refusée` : `planSpecial` puis `placeOrder` refusée laisse `specialDays` tel que choisi ; l'annulation `planSpecial(state, false)` le retire.

  `test/save.test.js` : `partie V1.2 chargée` (état sans les trois champs) → `loadGame` rend un état valide, au même jour, avec les tableaux vides.
- [ ] **Step 2 :** lancer les deux fichiers de test ; échec attendu.
- [ ] **Step 3 :** écrire le code (`special.js`, options de `simulateDay`, champs du rapport, `migrate`).
- [ ] **Step 4 :** lancer `npm test` (tout vert).
- [ ] **Step 5 :** commit « Jour spécial, visites, stand fermé et reprise des parties V1.2 ».

### Task A3 : défis de fin d'été et carnet

**Files :** Create `src/sim/challenges.js`, `src/ui/carnet.js`, `test/challenges.test.js` ; Modify `style.css` (bloc `/* carnet */` en fin de fichier).

**Interfaces :**
- Produces :
  - `CHALLENGES` : `[{id:'recette', label:'Plus de 200 € en un jour'}, {id:'cent', label:'100 verres dans la journée'}, {id:'reputation', label:'Réputation à 90'}, {id:'palier', label:'Couverture « Entrepreneur de l'été »'}, {id:'drone', label:'Drone remboursé', hidden:true}]`. `drone` reste caché jusqu'à la V3.
  - `challengeStatus(state) -> {id, label, done, progress:0..1}[]`.
  - `newlyDone(before, after) -> id[]`.
  - `tierGauge(state) -> {title, next:string|null, ratio:0..1}` : bénéfice provisoire comme `finalScore`, seuils 2000 / 3700 / 5000.
  - `showCarnet(root, state, tab='bulletins') -> Promise<void>` : deux onglets. « Bulletins » : chaque jour, bulletin lu la veille (pictogrammes `windIcon`, `seaIcon`) à côté du temps observé (température et pluie des 3 tranches). « Défis » : la liste, avec une jauge par défi et la jauge du palier.
- Consumes : `finalScore`, `truthOf`, `icon` de `hud.js`.

Décisions : seuils **[Hypothèse]** recalés en C1, pour que le profil expert les atteigne tous avant le 31 août et le profil `applique` au moins deux.

- [ ] **Step 1 : tests** — `test/challenges.test.js` : `cent verres` (historique avec un jour à 100 verres, défi fait) ; `progression` (meilleur jour à 150 €, progrès 0,75) ; `nouveaux défis` (`newlyDone` ne rend que les défis passés à fait) ; `palier` (bénéfice 4000 donne « Entrepreneur de l'été », `next` « Le roi de la citronnade normande ») ; `drone caché` (absent de `challengeStatus`).
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire le code. Le carnet DOM est vérifié par une capture headless sur une page de test temporaire.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Défis de fin d'été et carnet de bord ».

### Task A4 : Business Intelligence

**Files :** Create `src/ui/bi.js`, `test/bi.test.js` ; Modify `style.css` (bloc `/* bi */` en fin de fichier).

**Interfaces :**
- Produces :
  - `biSeries(state, {eventsOf = () => []} = {}) -> {days:[{day, revenue, profit, temp, rain, sold, lost, price, stock:{lemonsKg, sugarKg, cups, iceKg}, marks:string[]}]}`. `marks` : `'event'`, `'ad'`, `'buy'`, `'special'`.
  - `franzChartComment(series) -> string | null` : au plus une phrase de 3 lignes au plus. Exemple : « Regarde : tes meilleurs jours sont les jours de grand soleil ».
  - `showBI(root, state) -> Promise<void>`.
- Consumes : `report.stockEnd`, `report.special` (A2 ; un champ absent compte comme vide) ; `eventsOf(day)` fourni par B2 (`eventsOn` de A1) ; `state.weather` ; `state.ads`.

Décisions :
- Deux graphes sur canvas :
  - bâtons de recette et de bénéfice par jour, bénéfice négatif en rouge sous l'axe, pictogramme météo sous chaque jour ;
  - courbes des stocks.
- Repères pour les événements, les publicités et les achats.
- Un toucher sur un jour ouvre son détail : température, verres vendus, clients perdus, prix.
- Couleurs suivant le skill `dataviz` (palette lisible en clair, sans légende superflue).

- [ ] **Step 1 : tests** — `test/bi.test.js` : `séries` (historique de 3 jours, profit = recette − coûts) ; `champs absents` (un rapport V1.2 sans `stockEnd` donne un stock `null`, sans exception) ; `commentaire` (5 jours de soleil à forte recette et 5 jours de pluie à faible recette donnent le commentaire soleil ; lignes ≤ 42).
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire le code ; capture headless avec un état de 30 jours fabriqué.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Business Intelligence : recette, bénéfice et stocks par jour ».

### Task A5 : mini-jeu Scrooble

**Files :** Create `src/games/scrooble.js` (règles pures), `src/games/scrooble-ui.js`, `src/games/mots.js` (dictionnaire), `test/scrooble.test.js` ; Modify `style.css` (bloc `/* scrooble */`).

**Interfaces :**
- Produces :
  - `newScrooble(seed) -> game`.
  - `placeWord(game, placements:[{r, c, letter}]) -> {ok, game, score, word?, reason?}`.
  - `neighbourTurn(game) -> {game, word, score}`.
  - `isWord(w) -> boolean`.
  - `showScrooble(root, {seed, onTurn(turnIndex), onQuit}) -> Promise<{finished:boolean, turns:number}>`.
- Contrat de mini-jeu commun à A5, A6 et A7 : `show…` résout à la fin ou à l'abandon. `onTurn` est appelé à chaque tour joué, pour que B3 fasse avancer l'horloge. `close()` sur l'objet promesse ferme le jeu de l'extérieur (éclaircie, fin de journée).

Décisions :
- Grille 9 × 9 avec cases bonus (lettre ×2 et mot ×2), 7 lettres en main, mot de départ posé au centre.
- Glisser-déposer à la souris et au doigt (Pointer Events).
- 5 tours contre la famille voisine, qui joue des mots de 3 à 5 lettres. Bouton « Arrêter ».
- Points des lettres à la française, sans reprendre la grille ni le logo du vrai jeu. Logo « Scrooble » dessiné en SVG.
- Dictionnaire : liste originale de 1 500 à 3 000 mots français courants, adaptés à un enfant de 8 ans (sans accents dans la grille), rédigée pour le projet. Pas de copie d'une liste sous licence incompatible.

- [ ] **Step 1 : tests** — `test/scrooble.test.js` :
  - `mot valide` ; `mot inconnu refusé` ;
  - `lettres alignées et reliées` (placements non alignés : refusé) ;
  - `score avec bonus` ;
  - `la famille joue un mot du dictionnaire`, pour 20 graines ;
  - `cinq tours puis fin` ;
  - `dictionnaire` : plus de 1 500 mots, tous en majuscules A à Z.
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire le code ; captures headless de la grille sur une page de test temporaire.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Mini-jeu Scrooble ».

### Task A6 : mini-jeu « Les 7 familles de Villers »

**Files :** Create `src/games/familles.js`, `src/games/familles-ui.js`, `test/familles.test.js` ; Modify `style.css` (bloc `/* familles */`).

**Interfaces :** `newFamilles(seed) -> game` ; `ask(game, from, target, family, member) -> {game, got:boolean, replay:boolean}` ; `botTurn(game, player) -> {game, ask}` ; `showFamilles(root, {seed, onTurn, onQuit}) -> Promise<{finished, turns}>`, même contrat que A5.

Décisions :
- Familles Citron, Pêcheur, Primeur, Paléontologue, Maître-nageur, Glacier, Plagiste, avec 6 membres chacune : grand-père, grand-mère, père, mère, fils, fille.
- Camille et 3 joueurs ; on touche une carte d'un adversaire pour demander, puis on choisit la famille et le membre. Bonne pioche : on rejoue. Les joueurs automatiques demandent une carte d'une famille qu'ils ont en main.
- Partie d'environ 5 minutes ; bouton « Arrêter ». Cartes dessinées en SVG aux couleurs de Villers.

- [ ] **Step 1 : tests** — `test/familles.test.js` :
  - `42 cartes distribuées` ;
  - `demande réussie : on rejoue` ;
  - `pioche` ;
  - `famille complète posée` ;
  - `fin de partie quand les 7 familles sont posées`, pour 20 graines, en moins de 200 tours de joueurs automatiques.
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire le code ; capture headless.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Mini-jeu des 7 familles de Villers ».

### Task A7 : mini-jeu du morpion

**Files :** Create `src/games/morpion.js`, `src/games/morpion-ui.js`, `test/morpion.test.js` ; Modify `style.css` (bloc `/* morpion */`).

**Interfaces :** `newMatch(seed) -> match` ; `play(match, cell) -> {match, winner?:'x'|'o'|'nul', matchOver}` ; `childMove(match) -> cell` ; `showMorpion(root, {seed, onTurn, onQuit}) -> Promise<{finished, turns, camilleWon}>`, même contrat que A5, plus `interrupt()` : un client arrive et la partie s'interrompt.

Décisions :
- Grille 3 × 3 à la craie sur l'ardoise : croix pour Camille, ronds pour l'enfant.
- Match en 3 manches gagnantes, au plus 5. Les manches nulles comptent dans les 5 ; à 5 manches sans vainqueur, le plus de manches gagne, sinon match nul.
- L'enfant joue au hasard (en bloquant une victoire immédiate une fois sur deux), puis mieux après chaque manche perdue (il bloque toujours, puis cherche aussi à gagner).

- [ ] **Step 1 : tests** — `test/morpion.test.js` :
  - `victoire en ligne` ;
  - `nul` ;
  - `fin du match à 3 manches` ;
  - `au plus 5 manches` ;
  - `l'enfant bloque mieux après une défaite` : sur 200 positions, le taux de blocage est plus haut à la manche 2 qu'à la manche 1 ;
  - `un match nul reste fréquent` : sur 300 matchs simulés contre un joueur simple, au moins 15 % de manches nulles.
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire le code ; capture headless.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Mini-jeu du morpion sur l'ardoise ».

### Task A8 : actions suggérées en journée

**Files :** Create `src/sim/suggest.js`, `test/suggest.test.js`.

**Interfaces :** `nextSuggestion(ctx) -> {id, text, action:{type:'price', delta:number} | {type:'order'} | {type:'none'}} | null`, avec `ctx = {minute, lastMinute:number|null, day, state, view, forecastTemp, temp, events}`. `view` est le retour de `liveView` (stocks et ventes du moment).

Décisions :
- Au plus une suggestion par heure de jeu (`minute - lastMinute >= 60`) ; aucune avant 9 h 30 ni après 20 h 30.
- Règles, dans cet ordre de priorité :
  1. plus de 4 °C au-dessus de la prévision et prix au-dessous du prix de référence − 0,30 € : « Il fait plus chaud que prévu : je pourrais monter mon prix ! » (`price +0.3`) ;
  2. plus de 30 % des clients repartis pour le prix sur la dernière heure : « Trop cher pour eux : je baisse un peu ? » (`price -0.2`) ;
  3. gobelets ≤ 10 : « Plus que 10 gobelets ! » (`order`) ;
  4. citrons sous 1 kg : « Presque plus de citrons ! » (`order`) ;
  5. événement du jour à forte affluence, avant 11 h : « Beaucoup de monde aujourd'hui : je presse d'avance ? » (`none`).
- Chaque texte tient en 2 bulles de 42 caractères au plus.

- [ ] **Step 1 : tests** — `test/suggest.test.js` : un test par règle ; `une par heure` (deux appels à 30 min d'écart : le second rend null) ; `heures limites` ; `textes courts`.
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire le code.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Actions suggérées en journée ».

### Task A9 : autres bruitages

**Files :** Modify `src/audio.js`, `test/` (test pur des paramètres si le module en expose).

**Interfaces :** nouvelles méthodes de l'objet rendu par `createAudio()` : `press()` (presse-agrume), `tpe()` (bip du terminal), `horn()` (klaxon « pouet-pouet » du triporteur), `rain(on:boolean)` (pluie en boucle douce), `drone(on:boolean)` (bourdonnement de la vue drone), `cards()` (cartes battues), `chalk()` (craie), `cheer()` (petits applaudissements). Toutes muettes si `muted`, sans exception si l'AudioContext manque.

- [ ] **Step 1 :** test `sons muets` : avec un AudioContext factice, aucun nœud n'est créé quand `muted` vaut true, et aucune exception sans AudioContext.
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire les sons en Web Audio, chacun de 0,1 à 0,8 s, sauf les boucles `rain` et `drone`.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Autres bruitages ».

### Task A10 : vue drone

**Files :** Create `src/render/drone-view.js`, `test/drone-view.test.js` ; Modify `src/render/scene.js`, `src/main.js` (bouton et déclenchement), `style.css`.

**Interfaces :**
- Produces :
  - `flightPath(kind:'survol'|'camille', day) -> {duration:number, at(t) -> {pos, target, fov}}`, en secondes réelles ;
  - `autoFlightDue(ctx) -> boolean` ;
  - dans la scène, `scene.fly(path) -> Promise<void>` et `scene.flying`.
- Consumes : `CAMERA`, moteur `poly3d.js`.

Décisions :
- Survol : départ au-dessus des falaises des Vaches Noires, la caméra longe la plage jusqu'au stand, puis revient à la vue de jeu, en 10 à 12 s.
- Plan « Camille » : le drone s'approche du stand et filme Camille au travail, en 5 s.
- Le temps de jeu continue pendant le vol.
- Déclenchement automatique au plus une fois par 2 heures de jeu, jamais pendant un plan rapproché, un panneau, la pause, les explications du jour 1, un mini-jeu ou le parcours rapide. Le bouton « drone » marche à tout moment sauf dans ces cas ; un toucher pendant le vol l'abrège.
- Vu d'en haut seulement : mâts des 27 drapeaux de l'UE, avec le drapeau européen et le drapeau français au centre, flottant selon le vent du jour ; animations de plage simples (baigneurs, ballon, poste de secours avec son drapeau vert, jaune ou rouge selon la mer).
- Performance : pendant le vol, le décor est rendu à chaque image en résolution réduite (moitié du repère 960×540, mis à l'échelle), sans ombres ni masque de mer. Mesurer le temps par image : objectif ≤ 40 ms en Edge headless sans GPU. Sinon, réduire les maillages lointains (tri par distance, faces au-delà de 250 m ignorées). Retour à la vue de jeu : un seul re-rendu du décor.

- [ ] **Step 1 : tests** — `test/drone-view.test.js` :
  - `trajet continu` : pas de saut de position de plus de 5 m entre deux pas de 1/30 s ;
  - `retour à la caméra de jeu` : `at(duration)` égale `CAMERA` ;
  - `pas de vol interdit` : `autoFlightDue` rend false avec `zooming`, `panelOpen`, `paused`, `tourActive`, `miniGame` ou `parcours`, et true sinon après 2 heures de jeu ;
  - `drapeaux` : 27 mâts, avec le drapeau européen et le drapeau français au centre.
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire le code ; captures headless d'au moins 3 instants du survol et du plan Camille, et mesure du temps par image.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Vue drone : survol de la digue et plan rapproché sur Camille ».

---

## Vague B — branchement dans le jeu (3 agents en parallèle, après la fusion de la vague A)

Chaque agent touche `src/main.js` et `src/ui/panels.js`. Les fusions de B1, B2 et B3 se font dans cet ordre, et le contrôleur résout les conflits.

### Task B1 : événements, Jour spécial, suggestions

**Files :** Modify `src/main.js`, `src/ui/panels.js`, `src/render/anims.js`, `src/render/anims-art.js`, `src/flow.js` ; Test `test/flow.test.js`, `test/anims.test.js`.

**Interfaces :**
- Consumes : A1, A2, A8.
- Produces : `resimulate(day, state, minute, change)` dans `flow.js`, qui généralise `repriceDay`. `change` vaut `{price}`, `{visits}` ou `{closed}`. La re-simulation part de l'état du matin et cumule les changements déjà faits.

Décisions :
- **Annonces** : le soir, les annonces de A1 arrivent comme messages du téléphone (bip et bandeau), avant 18 h. Le panneau du soir les rappelle en une ligne au-dessus de la commande.
- **Affiche de l'événement** : le jour même, une affiche sur un réverbère porte l'intitulé de l'événement. Les grands événements animés sont pour la V3.
- **Jour spécial** :
  - case « Jour spécial demain (−30 %) » dans le panneau du soir, avec un avertissement si le bonus de la semaine est déjà pris ;
  - le soir, l'ardoise affiche « Demain : Jour spécial, −30 % ! », en plan rapproché ;
  - le jour même, prix barré et prix bradé sur l'ardoise, et petite banderole sur le stand ;
  - le bilan du soir montre `specialComparison`.
- **Suggestions** : bulle de Camille ; un toucher fait l'action. `price` passe par `priceStep` ; `order` ouvre le rappel de commande.

- [ ] **Step 1 : tests** — dans `test/flow.test.js` :
  - `resimulate cumule prix et visites` ;
  - `annonce de la veille dans les messages du soir` : la fonction pure qui prépare les messages du soir contient l'annonce de la grève la veille du jour de grève.

  Dans `test/anims.test.js` : `ardoise du Jour spécial` (textes de la veille et du jour, 2 lignes au plus).
- [ ] **Step 2 :** lancer les tests ; échec attendu.
- [ ] **Step 3 :** écrire le code ; vérifier dans le vrai jeu par CDP (script de pilotage comme `revue12/drive.mjs`) : soir avec annonce, Jour spécial choisi, journée spéciale, bilan.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Branche les événements, le Jour spécial et les suggestions ».

### Task B2 : carnet, défis, Business Intelligence, bruitages, messages du téléphone

**Files :** Modify `src/main.js`, `src/ui/hud.js`, `src/ui/panels.js`, `style.css` ; Test `test/ui.test.js`.

**Interfaces :** consomme A3, A4 et A9.

Décisions :
- Deux boutons dans la barre de suivi dépliée : « Carnet » (`showCarnet`) et « Business Intelligence » (`showBI`). L'horloge est en pause pendant ces panneaux (`panelOpen`).
- Petite jauge du palier sous la barre repliée (`tierGauge`).
- Chaque défi réussi donne un message de l'oncle Franz le soir (`newlyDone`).
- `franzChartComment` est envoyé au plus une fois par semaine, le soir.
- Branchement des sons :
  - `press` à chaque événement `press` visible, au plus un toutes les 2 s réelles ;
  - `tpe` à chaque vente par carte ;
  - `horn` à l'arrivée du triporteur ;
  - `rain` pendant les tranches de pluie.
  - Le bruit de page existe déjà.

- **Messages du téléphone** (demande de l'utilisateur du 4 décembre 2026) :
  - le bandeau d'arrivée d'un message (`toasts.js`, `.toast`) doit se voir comme une notification de téléphone :
    - carte arrondie claire posée dans un petit cadre de téléphone qui glisse depuis le haut ;
    - icône de la messagerie inventée (bulle verte, sans vraie marque) ;
    - nom de la messagerie, expéditeur et « maintenant » ;
    - texte du message en bulle ;
  - à l'ouverture, le téléphone garde le même style de messagerie.
- **Message de 17 h** : un message s'affiche avec exactement ce texte : « 17h, c'est l'heure de préparer la journée de demain ». Il arrive avant le conseil de l'oncle Franz, avec le bip.

- [ ] **Step 1 : tests** — dans `test/toasts.test.js` : `message de 17 h` (le texte exact, en premier dans la file à 17 h).

  Dans `test/ui.test.js` : `message de défi réussi` (la fonction pure des messages du soir contient le défi passé à fait) ; `commentaire BI au plus une fois par semaine`.
- [ ] **Step 2 :** lancer les tests ; échec attendu.
- [ ] **Step 3 :** écrire le code ; capture par CDP de la barre dépliée, du carnet et de la BI dans le vrai jeu.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Branche le carnet, les défis, la Business Intelligence et les bruitages ».

### Task B3 : jours gris, invitations et mini-jeux

**Files :** Create `src/sim/grey.js`, `test/grey.test.js` ; Modify `src/main.js`, `src/render/anims.js`, `src/render/anims-art.js`.

**Interfaces :**
- Consumes : A2 (`opts.visits`, `opts.closed`, `state.loyal`, `state.invites`), A5, A6, A7, et `resimulate` de B1. Si B1 n'est pas encore fusionné, écrire `resimulate` sous ce nom exact, et le contrôleur garde une seule version à la fusion.
- Produces : `isGreyDay(dayWeather) -> boolean` (pluie, ou moins de 18 °C sur au moins deux tranches) ; `invitationFor(state, day) -> {game:'scrooble'|'familles'|'morpion', at:number, from, lines} | null` ; `loyalVisits(state, day, slots) -> {t, qty, who}[]`.

Décisions :
- **Invitations** :
  - Scrooble et 7 familles : au plus 3 dans l'été en tout, jamais deux le même jour, au plus une par jour gris ;
  - morpion : une fois par jour gris au plus, hors limite.
  - L'heure est tirée entre 10 h et 15 h, selon la graine.
- **Partie de Scrooble ou de 7 familles** :
  - l'horloge avance de 180 minutes en tout, réparties sur les tours (Scrooble : 36 min par tour sur 5 tours ; 7 familles : au prorata des familles posées) ;
  - stand fermé (`opts.closed`) depuis le départ de Camille ; l'ardoise affiche « Je reviens vite ! » ;
  - si une tranche sans pluie arrive pendant la partie, un message prévient Camille, qui peut arrêter.
- **Partie de morpion** :
  - environ 60 minutes en tout, le stand reste ouvert ;
  - la prochaine arrivée d'un client de la chronologie interrompt la partie (`interrupt`) ;
  - à la fin, la famille de l'enfant achète 3 verres (`opts.visits`).
- **Récompense** : les voisins deviennent des clients fidèles (`state.loyal`). Au premier beau jour suivant, 4 verres achetés en tranche 1 (`loyalVisits`) ; `used` passe à true.
- **Animations des jours gris** (n° 258 à 266) dans `anims.js` :
  - 258 : flaques et enfant qui saute ;
  - 259 : fenêtres allumées de jour ;
  - 260 à 262 : silhouettes de joueurs derrière les fenêtres et sous l'auvent d'une cabine ;
  - 263 : Camille fait ses comptes ;
  - 264 et 265 : Camille traverse sous la pluie vers la villa ou la cabine ;
  - 266 : morpion à l'ardoise.
- **Avance rapide** : elle reste possible hors mini-jeu.
- **Fin de journée** : la soirée attend la fin ou la fermeture du mini-jeu (`close()` à 21 h).

- [ ] **Step 1 : tests** — `test/grey.test.js` :
  - `trois invitations au plus dans l'été` (20 graines) ;
  - `jamais deux le même jour` ;
  - `morpion hors limite` ;
  - `invitation seulement un jour gris` ;
  - `clients fidèles au premier beau jour, une seule fois` ;
  - `parcours rapide sans invitation` : `invitationFor` rend null avec `state.parcours`.
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire le code ; vérifier par CDP un jour gris avec invitation acceptée et refusée, l'éclaircie, et le mini-jeu ouvert à 21 h.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Jours gris : animations, invitations et mini-jeux ».

---

## Vague C — équilibre, version, relecture

### Task C0 : explications complètes au début du jeu

**Files :** Modify `src/ui/tour.js`, `src/main.js`, `style.css` ; Test `test/tour.test.js`.

Demande de l'utilisateur (4 décembre 2026) : au début du jeu, présenter les bandeaux et toutes les commandes, pour apprendre. Aujourd'hui, `TOUR` (13 étapes, jour 1) ne couvre que le bandeau d'état et la barre de suivi repliée.

Décisions :
- **Jour 1, matin** : l'horloge est arrêtée, un toucher passe à l'étape suivante. Une bulle pointe chaque élément, dans cet ordre :
  1. le bandeau d'état ;
  2. la barre de suivi repliée et sa jauge du palier ;
  3. le bouton de dépliage, puis, barre dépliée, les boutons Carnet et Business Intelligence ;
  4. l'ardoise et le changement de prix ;
  5. les boutons pause, ×4 et son ;
  6. le bouton drone ;
  7. le téléphone ;
  8. le bouton « Commander avant 18 h » ;
  9. le « ? ».
- **Jour 1, premier soir** (panneau du soir) : une seconde série présente le bulletin et ses quatre indices, la commande (+ et −), le bouton de l'oncle Franz qui reporte ses quantités, le catalogue d'équipements, la publicité et la case Jour spécial.
- Une étape dont la cible est absente ou cachée est sautée.
- Chaque texte tient en 2 lignes de 42 caractères au plus.
- Le « ? » rejoue la série du moment (journée ou soir).
- Rien dans le parcours rapide.

- [ ] **Step 1 : tests** — `test/tour.test.js` :
  - `chaque commande présentée` : les sélecteurs des deux séries couvrent la liste ci-dessus ;
  - `textes courts` ;
  - `cible absente sautée` : fonction pure `nextStep(steps, i, exists)`.
- [ ] **Step 2 :** lancer le test ; échec attendu.
- [ ] **Step 3 :** écrire le code ; captures par CDP de chaque étape d'une nouvelle partie.
- [ ] **Step 4 :** lancer `npm test`.
- [ ] **Step 5 :** commit « Explications complètes du premier jour ».

### Task C1 : calage de l'équilibre

**Files :** Modify `src/sim/events.js` (effets), `src/sim/challenges.js` (seuils), `src/sim/strategies.js` (le profil expert choisit un Jour spécial par semaine, le jour le plus chaud annoncé), `tools/simulate-summer.js`.

Objectifs :
- profil expert : triporteur vers la mi-août (jours 44 à 48) ;
- couverture « Le roi » atteignable par l'expert, seulement certains étés ;
- défis comme en A3 ;
- un Jour spécial bien choisi rapporte plus qu'un jour comparable, en moyenne sur 50 étés.

- [ ] **Step 1 :** lancer `node tools/simulate-summer.js` avant et après le calage ; noter les chiffres dans le rapport.
- [ ] **Step 2 :** lancer `npm test`, puis commit « Cale l'équilibre de la V2 ».

### Task C2 : version et documents

- [ ] **Step 1 :** `VERSION = 'V2.0'` dans `src/version.js`, dans `test/version.test.js`, dans `CLAUDE.md` (architecture : `src/games/`, nouveaux modules) et dans le § 18 du CDC.
- [ ] **Step 2 :** passer le parcours rapide en entier (`?parcours=1`) par CDP : aucune invitation, aucun mini-jeu, pas d'erreur dans la console, couverture finale affichée.
- [ ] **Step 3 :** lancer `npm test`, puis commit « Version V2.0 ».

### Task C3 : relecture de toute la branche

Relecteur sur le modèle le plus capable : `git diff main...v2`, avec les points du Review Focus. Vérification dans le vrai jeu par CDP. Une vague de correctifs, puis publication avec l'accord de l'utilisateur.
