# Citronnade — plan 1 : le socle jouable

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** une partie jouable de bout en bout dans le navigateur — 62 journées, météo et bulletin, commande au primeur, prix, journée animée de 5 minutes, bilan, sauvegarde, faillite et fin de partie — avec l'équipement de départ.

**Architecture:** la simulation est un ensemble de modules ES purs (`src/sim/`), sans DOM, testés avec `node --test`. Une journée est simulée d'avance minute par minute et produit une chronologie d'événements que le rendu rejoue en temps réel. Le rendu reprend les moteurs des maquettes (`cdc/maquettes/`) : décor 3D précalculé une fois par journée dans un canevas hors écran, puis passants et Camille dessinés par-dessus à chaque image. L'interface (tableau de bord, panneaux du soir, bilan) est en HTML/CSS par-dessus le canevas.

**Tech Stack:** JavaScript (modules ES), canvas 2D, HTML/CSS, `node --test` (Node 24, aucune dépendance), GitHub Pages.

**Spec:** `cdc/cahier-des-charges.md` (validé) ; annexes `cdc/animations-passants.md`, `cdc/maquettes/`.

### Découpage en plans

Le cahier des charges couvre plusieurs sous-systèmes ; chacun aura son plan, et chaque plan livre un jeu qui fonctionne :

1. **Socle jouable** (ce plan).
2. Équipements, paiements et publicité : tables 1 à 5, presse-agrumes, verres de luxe, caisse, TPE, paiement par téléphone, publicité, camionnette de livraison du matériel.
3. Drone de livraison, vue drone et plan rapproché.
4. Animations de passants (catalogue), événements (14 juillet, Patrouille de France, 15 août, hélicoptère, pompiers), vues spéciales.
5. Téléphone et messagerie, conseiller, aide des cinq premiers jours, couverture du magazine de fin, son.
6. Finitions : tactile et petits écrans, performances, publication.

## Global Constraints

- JavaScript sans bibliothèque ni outil de build ; modules ES chargés directement par `index.html` ; publication GitHub Pages depuis un dépôt public.
- Aucune dépendance npm ; `package.json` sert uniquement au script de test.
- Période : du jeudi 1er juillet au mardi 31 août 2027, 62 journées ; jour 1 = 2027-07-01.
- Journée de vente 9 h – 21 h ; une journée dure 5 minutes réelles (une heure de jeu = 25 s) ; trois tranches météo : 9–13 h, 13–17 h, 17–21 h.
- Départ : 50 € ; 5 kg de citrons, 1 kg de sucre, 50 gobelets ; table pliante, chaise, presse-agrume manuel ; ni glace ni verres de luxe.
- Recette : 10 g de sucre et un gobelet par verre ; 1 kg de citrons = 40 verres ; 1 kg de glace refroidit 10 verres.
- Demande nulle sous la pluie ou sous 18 °C ; modérée de 18 à 26 °C ; importante de 26 à 32 °C ; exceptionnelle au-dessus de 32 °C.
- Week-end : population ×1,2. 14 juillet 2027 (mercredi) : ×1,45 ce jour seul. 15 août 2027 (dimanche) : bonus week-end seul.
- Prix de référence 1,50 € au départ ; chaque client a un prix maximal tiré autour de ce prix et achète si le prix affiché est inférieur ou égal ; citronnade tiède (sans glace) : prix maximal −30 %.
- Verre pressé non vendu perdu après 30 minutes de jeu ; citrons perdus après 3 jours ; glace : perte de 10 % par tranche au-dessus de 26 °C, 20 % au-dessus de 32 °C, rien ne se garde au lendemain.
- Primeur : prix moyens citrons 3 €/kg, sucre 1,50 €/kg, glace 1 €/kg, gobelets 5 € les 100, variation quotidienne ±20 % ; commande avant 18 h, livraison à 9 h, retard possible entre 10 h et 12 h.
- Bulletin météo à 17 h, en quatre indices (pression, vent, nuages, mer), justes environ 9 fois sur 10 ; jamais « il fera beau ».
- Sauvegarde dans `localStorage`, un instantané par journée ; export et import de la partie en fichier JSON.
- Faillite : le soir, plus de quoi faire un verre complet le lendemain et pas assez d'argent pour le racheter ; le jeu s'arrête et explique pourquoi.
- Textes du jeu en français, courts et simples (joueur visé : 8 ans) ; Camille est un garçon.
- Marques réelles interdites (logos inventés).

## Review Focus

1. **Prix saisi absurde** (vide, négatif, 0, 999, virgule française « 1,5 ») : le champ accepte la virgule, borne le prix entre 0,10 € et 9,90 € et ne produit jamais de NaN.
2. **Commande plus chère que l'argent disponible** : la commande est refusée avec un message, ou réduite ; l'argent ne devient jamais négatif.
3. **`localStorage` indisponible** (navigation privée, stockage plein) : le jeu fonctionne quand même et prévient que la partie ne sera pas sauvegardée.
4. **Onglet en arrière-plan puis repris** : le temps de jeu n'avance pas par bonds (pas de journée entière écoulée d'un coup) ; le pas de temps par image est plafonné.
5. **Rupture de stock en pleine tranche** (plus de citrons, de sucre ou de gobelets) : les clients suivants sont comptés perdus, aucun stock ne devient négatif, la vente reprend après la livraison tardive.

---

## File Structure

```
index.html                    page du jeu : canevas, calques d'interface, chargement des scripts
style.css                     styles de l'interface (tableau de bord, panneaux, bilan)
package.json                  {"type":"module","scripts":{"test":"node --test"}}
src/sim/rng.js                générateur pseudo-aléatoire à graine
src/sim/calendar.js           dates de l'été 2027, week-end, fériés, facteur de population
src/sim/weather.js            météo des 62 jours, classes de demande, bulletin et son texte
src/sim/economy.js            prix moyens du primeur, prix du jour, coût d'une commande
src/sim/stock.js              recette, verres possibles, consommation, citrons abîmés, glace fondue
src/sim/demand.js             affluence par heure, prix de référence, tirage d'un client, décision d'achat
src/sim/day.js                simulation d'une journée minute par minute → rapport + chronologie
src/sim/game.js               état initial, commande, livraison, passage au jour suivant, faillite, score final
src/save.js                   sauvegarde localStorage, export, import
src/render/scene.js           décor 3D précalculé, projection des positions, dessin des passants et de Camille
src/ui/hud.js                 bandeau d'état, tableau de bord, barre de point mort, voyant d'alerte
src/ui/panels.js              écran titre, panneau du soir (bulletin, carnet, commande, prix), bilan, faillite, fin
src/main.js                   boucle de jeu, horloge (5 min / journée), pause, avance rapide, enchaînement des phases
src/engine/                   copies des moteurs des maquettes : moteur.js, personnages.js, poly3d.js, monde3d.js (scripts classiques, globaux)
test/*.test.js                tests node --test des modules src/sim/ et src/save.js
tools/simulate-summer.js      simulation d'un été entier sans interface (équilibrage)
```

Les fichiers de `src/engine/` restent des scripts classiques qui exposent des globaux (`T`, `M`, `person`, `camille`…), chargés par `index.html` avant `src/main.js` ; seuls `src/render/scene.js` et `src/ui/*` y accèdent, via `globalThis`.

## Shared types

Utilisés par toutes les tâches (documentés en JSDoc dans `src/sim/game.js`) :

```js
/** @typedef {{temp:number, rain:boolean}} Slot */
/** @typedef {{pressure:'hausse'|'stable'|'baisse', wind:0|1|2|3|4, clouds:'cumulus'|'cirrus'|'stratus'|'cumulonimbus', sea:'calme'|'peu agitée'|'agitée'}} Bulletin */
/** @typedef {{slots:[Slot,Slot,Slot], bulletin:Bulletin}} DayWeather   // bulletin = prévision pour CE jour, lue la veille à 17 h */
/** @typedef {{lemonsKg:number, sugarKg:number, iceKg:number, cups:number}} Order */
/** @typedef {{lemons:{kg:number, day:number}[], sugarKg:number, iceKg:number, cups:number}} Stock */
/** @typedef {{goods:number, total:number}} Costs */
/** @typedef {{day:number, revenue:number, glassesSold:number, clientsLost:number, lostReasons:{price:number, stock:number, wait:number},
 *   tips:number, costs:Costs, breakEvenGlasses:number, wastedGlasses:number, lemonsSpoiledKg:number, iceMeltedKg:number,
 *   reputationEnd:number, remarks:{kind:'compliment'|'reproche', text:string}[], deliveryMinute:number}} DayReport */
/** @typedef {{t:number, type:'arrive'|'buy'|'leave'|'press'|'waste'|'delivery'|'tip', clientId?:number, foreign?:boolean, qty?:number, reason?:'price'|'stock'|'wait'}} TimelineEvent  // t = minutes depuis 9 h (0..720) */
/** @typedef {{version:1, seed:number, day:number, money:number, reputation:number, price:number, prepareTarget:number,
 *   stock:Stock, order:Order, equipment:{stand:0, press:0}, weather:DayWeather[], history:DayReport[], over:null|'bankrupt'|'finished'}} GameState */
```

---

### Task 1: Squelette du projet et premier test

**Files:**
- Create: `package.json`, `index.html`, `style.css`, `src/main.js`, `src/sim/rng.js`, `test/rng.test.js`
- Create: `src/engine/moteur.js`, `src/engine/personnages.js`, `src/engine/poly3d.js`, `src/engine/monde3d.js` (copies de `cdc/maquettes/`)
- Modify: `CLAUDE.md` (commandes)

**Interfaces:**
- Produces: `createRng(seed:number): () => number` (mulberry32, valeurs dans [0,1)) ; `randInt(rng, min, max): number` (bornes incluses).

- [ ] **Step 1: Write the failing test** `test/rng.test.js`

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createRng, randInt } from '../src/sim/rng.js';
test('même graine, même suite', () => { const a=createRng(42), b=createRng(42); for(let i=0;i<5;i++) assert.equal(a(), b()); });
test('valeurs dans [0,1)', () => { const r=createRng(7); for(let i=0;i<1000;i++){ const v=r(); assert.ok(v>=0 && v<1); } });
test('randInt bornes incluses', () => { const r=createRng(1), seen=new Set(); for(let i=0;i<500;i++) seen.add(randInt(r,1,3)); assert.deepEqual([...seen].sort(), [1,2,3]); });
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL (module introuvable).
- [ ] **Step 3: Implement** `package.json` (`{"name":"citronnade","private":true,"type":"module","scripts":{"test":"node --test"}}`), `src/sim/rng.js`. `index.html` : un `<canvas id="scene" width="960" height="540">`, un `<div id="ui">`, `<link rel="stylesheet" href="style.css">`, les quatre scripts de `src/engine/` en scripts classiques puis `<script type="module" src="src/main.js">`. `src/main.js` affiche « Citronnade » sur le canevas. Copier les quatre moteurs depuis `cdc/maquettes/` sans modification.
- [ ] **Step 4: Run** `npm test` — Expected: 3 tests PASS. Ouvrir `index.html` dans le navigateur : le titre s'affiche, la console ne montre aucune erreur.
- [ ] **Step 5:** ajouter à `CLAUDE.md` une section « Commandes » : `npm test` (tous les tests), `node --test test/weather.test.js` (un fichier), ouvrir `index.html` directement ou via un serveur statique ; commit `chore: squelette du jeu et générateur aléatoire`.

### Task 2: Calendrier de l'été 2027

**Files:** Create `src/sim/calendar.js`, `test/calendar.test.js`

**Interfaces:**
- Produces: `DAYS = 62` ; `dateOfDay(day:number): {month:7|8, date:number, weekday:0..6}` (0 = dimanche ; jour 1 = jeudi 1er juillet) ; `isWeekend(day): boolean` ; `populationFactor(day): number` ; `formatDate(day): string` (ex. `'JEU 1 JUIL'`).

- [ ] **Step 1: Write the failing test**

```js
test('jour 1 = jeudi 1er juillet', () => assert.deepEqual(dateOfDay(1), {month:7, date:1, weekday:4}));
test('jour 62 = mardi 31 août', () => assert.deepEqual(dateOfDay(62), {month:8, date:31, weekday:2}));
test('week-end', () => { assert.equal(isWeekend(3), true); assert.equal(isWeekend(5), false); });   // sam 3, lun 5 juillet
test('14 juillet (mercredi) : ×1,45 le jour seul', () => { assert.equal(populationFactor(14), 1.45); assert.equal(populationFactor(15), 1); });
test('15 août (dimanche) : bonus week-end seul', () => assert.equal(populationFactor(46), 1.2));
test('semaine ordinaire', () => assert.equal(populationFactor(6), 1));
test('format', () => { assert.equal(formatDate(1), 'JEU 1 JUIL'); assert.equal(formatDate(46), 'DIM 15 AOUT'); });
```

- [ ] **Step 2: Run** `node --test test/calendar.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** `calendar.js`. Les fériés appliquent la règle du cahier des charges (§ 4, mardi/jeudi/lundi/vendredi/mercredi/week-end) en fonction du jour de la semaine, même si 2027 n'utilise que les cas mercredi et dimanche.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(sim): calendrier de l'été 2027`.

### Task 3: Météo des 62 jours et bulletin

**Files:** Create `src/sim/weather.js`, `test/weather.test.js`

**Interfaces:**
- Consumes: `createRng` (Task 1), `DAYS` (Task 2).
- Produces: `generateSummer(seed:number): DayWeather[]` (longueur 62, index 0 = jour 1) ; `demandClass(slot:Slot): 0|1|2|3` ; `bulletinText(b:Bulletin): string[]` (4 lignes) ; `truthOf(day:DayWeather): Bulletin` (bulletin exact correspondant à la météo réelle du jour).

Modèle (choix du rédacteur, à garder simple) : un type de journée tiré par une chaîne de Markov sur `beau-chaud`, `beau`, `variable`, `pluvieux` (probabilités de rester dans le même type 0,6) ; températures par tranche tirées dans une plage par type (`beau-chaud` 27–35 °C, `beau` 21–28, `variable` 17–24 avec pluie possible sur une tranche, `pluvieux` 14–19 avec pluie sur 2 tranches). `truthOf` associe : `beau-chaud` → pression hausse, vent 1, cumulus, mer calme ; `beau` → stable, 2, cumulus, peu agitée ; `variable` → baisse, 3, cirrus, peu agitée ; `pluvieux` → baisse, 4, stratus ou cumulonimbus, agitée. Le bulletin publié vaut `truthOf` dans 90 % des cas, sinon un type voisin.

- [ ] **Step 1: Write the failing test**

```js
const S=generateSummer(123);
test('62 jours de 3 tranches', () => { assert.equal(S.length, 62); S.forEach(d=>assert.equal(d.slots.length, 3)); });
test('déterministe par graine', () => assert.deepEqual(generateSummer(123), S));
test('classes de demande', () => {
  assert.equal(demandClass({temp:30, rain:true}), 0); assert.equal(demandClass({temp:17, rain:false}), 0);
  assert.equal(demandClass({temp:18, rain:false}), 1); assert.equal(demandClass({temp:26, rain:false}), 1);
  assert.equal(demandClass({temp:27, rain:false}), 2); assert.equal(demandClass({temp:33, rain:false}), 3); });
test('bulletin juste environ 9 fois sur 10', () => { let ok=0, n=0; for(let s=1;s<=20;s++) generateSummer(s).forEach(d=>{ n++; if(JSON.stringify(d.bulletin)===JSON.stringify(truthOf(d))) ok++; });
  assert.ok(ok/n>0.82 && ok/n<0.97); });
test('le texte ne dit jamais « beau »', () => S.forEach(d=>bulletinText(d.bulletin).forEach(l=>assert.ok(!/beau/i.test(l)))));
test('il pleut parfois, il fait parfois plus de 32 °C', () => { const all=Array.from({length:10},(_,i)=>generateSummer(i)).flat().flatMap(d=>d.slots);
  assert.ok(all.some(s=>s.rain)); assert.ok(all.some(s=>s.temp>32)); });
```

- [ ] **Step 2: Run** — Expected: FAIL. **Step 3: Implement.** `bulletinText` produit quatre lignes du type « PRESSION : EN HAUSSE », « VENT : FORCE 1 », « NUAGES : PETITS NUAGES RONDS (CUMULUS) », « MER : CALME ». **Step 4: Run** — PASS. **Step 5: Commit** `feat(sim): météo et bulletin marine`.

### Task 4: Prix du primeur et commande

**Files:** Create `src/sim/economy.js`, `test/economy.test.js`

**Interfaces:**
- Produces: `SUPPLY_MEAN = {lemonsKg:3, sugarKg:1.5, iceKg:1, cups100:5}` ; `supplierPrices(seed:number, day:number): {lemonsKg, sugarKg, iceKg, cups100}` ; `orderCost(order:Order, prices): number` (arrondi au centime ; les gobelets se commandent par 100).

- [ ] **Step 1: Write the failing test**

```js
test('prix du jour à ±20 % de la moyenne', () => { for(let d=1;d<=62;d++){ const p=supplierPrices(9,d);
  for(const k of Object.keys(SUPPLY_MEAN)) assert.ok(p[k]>=SUPPLY_MEAN[k]*0.8-1e-9 && p[k]<=SUPPLY_MEAN[k]*1.2+1e-9); } });
test('déterministe', () => assert.deepEqual(supplierPrices(9,5), supplierPrices(9,5)));
test('coût d\'une commande', () => assert.equal(orderCost({lemonsKg:2, sugarKg:1, iceKg:10, cups:100}, {lemonsKg:3, sugarKg:1.5, iceKg:1, cups100:5}), 22.5));
test('gobelets par paquets de 100 entamés', () => assert.equal(orderCost({lemonsKg:0, sugarKg:0, iceKg:0, cups:150}, {lemonsKg:3, sugarKg:1.5, iceKg:1, cups100:5}), 10));
```

- [ ] **Step 2–4:** run (FAIL), implement, run (PASS). **Step 5: Commit** `feat(sim): prix du primeur`.

### Task 5: Stock, recette, pertes

**Files:** Create `src/sim/stock.js`, `test/stock.test.js`

**Interfaces:**
- Produces: `RECIPE = {lemonsKg:0.025, sugarKg:0.010, cups:1, iceKg:0.1}` ; `glassesPossible(stock:Stock): number` (sans tenir compte de la glace) ; `consumeGlass(stock:Stock, iced:boolean): Stock` (citrons les plus anciens d'abord ; renvoie un nouvel objet) ; `spoilLemons(stock, today:number): {stock, lostKg}` (perdus si achetés il y a plus de 3 jours) ; `meltIce(stock, temp:number): {stock, lostKg}` ; `addDelivery(stock, order:Order, today:number): Stock`.

- [ ] **Step 1: Write the failing test**

```js
const start={lemons:[{kg:5, day:1}], sugarKg:1, iceKg:0, cups:50};
test('départ : 50 verres possibles (limite des gobelets)', () => assert.equal(glassesPossible(start), 50));
test('1 kg de citrons = 40 verres', () => assert.equal(glassesPossible({lemons:[{kg:1,day:1}], sugarKg:9, iceKg:0, cups:999}), 40));
test('un verre consomme la recette', () => { const s=consumeGlass({...start, iceKg:1}, true);
  assert.equal(s.cups, 49); assert.ok(Math.abs(s.sugarKg-0.99)<1e-9); assert.ok(Math.abs(s.iceKg-0.9)<1e-9); });
test('citrons de plus de 3 jours perdus', () => { const r=spoilLemons({...start, lemons:[{kg:2,day:1},{kg:1,day:4}]}, 5); assert.equal(r.lostKg, 2); assert.deepEqual(r.stock.lemons, [{kg:1,day:4}]); });
test('fonte de la glace', () => { assert.equal(meltIce({...start, iceKg:10}, 25).lostKg, 0); assert.ok(Math.abs(meltIce({...start, iceKg:10}, 28).lostKg-1)<1e-9);
  assert.ok(Math.abs(meltIce({...start, iceKg:10}, 33).lostKg-2)<1e-9); });
test('jamais de stock négatif', () => { let s={lemons:[{kg:0.03,day:1}], sugarKg:0.01, iceKg:0, cups:1}; s=consumeGlass(s,false);
  assert.equal(glassesPossible(s), 0); assert.ok(s.sugarKg>=0 && s.cups>=0 && s.lemons.every(l=>l.kg>=0)); });
```

- [ ] **Step 2–4:** run, implement (arrondir les masses à 1e-6 pour éviter les dérives flottantes), run. **Step 5: Commit** `feat(sim): stock et pertes`.

### Task 6: Demande et décision d'achat

**Files:** Create `src/sim/demand.js`, `test/demand.test.js`

**Interfaces:**
- Consumes: `demandClass` (Task 3), `populationFactor` (Task 2).
- Produces: `CLASS_FACTOR = [0, 1, 1.8, 2.6]` ; `BASE_CLIENTS_PER_HOUR = 30` **[hypothèse à caler, Task 11]** ; `clientsPerHour(slot:Slot, day:number, reputation:number): number` (espérance : base × facteur de classe × population × (0,7 + 0,6 × réputation/100)) ; `referencePrice(slot:Slot, reputation:number): number` ; `drawClient(rng, ref:number, month:7|8): {maxPrice:number, foreign:boolean, qty:1|2}` ; `buys(client, price:number, iced:boolean): boolean`.

Prix de référence : 1,50 € + 0,50 € au-dessus de 26 °C + 1,00 € au-dessus de 32 °C (au lieu de 0,50) + (réputation − 50) / 100 × 0,50 €. Prix maximal du client : `ref × (0,7 + 0,6 × rng())`, ×1,2 pour un étranger (15 % des clients en juillet, 25 % en août ; un étranger prend 2 verres une fois sur trois). Sans glace : prix maximal ×0,7.

- [ ] **Step 1: Write the failing test**

```js
test('pas de clients sous la pluie ni sous 18 °C', () => { assert.equal(clientsPerHour({temp:30,rain:true},6,50), 0); assert.equal(clientsPerHour({temp:16,rain:false},6,50), 0); });
test('plus de clients quand il fait chaud et le week-end', () => {
  assert.ok(clientsPerHour({temp:30,rain:false},6,50) > clientsPerHour({temp:22,rain:false},6,50));
  assert.ok(clientsPerHour({temp:22,rain:false},3,50) > clientsPerHour({temp:22,rain:false},6,50)); });
test('prix de référence', () => { assert.equal(referencePrice({temp:22,rain:false},50), 1.5); assert.equal(referencePrice({temp:28,rain:false},50), 2.0); assert.equal(referencePrice({temp:33,rain:false},50), 2.5); });
test('achat si prix ≤ prix maximal', () => { const c={maxPrice:2, foreign:false, qty:1}; assert.equal(buys(c,2,true), true); assert.equal(buys(c,2.01,true), false); assert.equal(buys(c,1.5,false), false); });
test('prix maximal autour de la référence', () => { const r=createRng(3); for(let i=0;i<200;i++){ const c=drawClient(r,1.5,7); assert.ok(c.maxPrice>=1.05-1e-9 && c.maxPrice<=1.5*1.3*1.2+1e-9); } });
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat(sim): demande et prix`.

### Task 7: Simulation d'une journée

**Files:** Create `src/sim/day.js`, `test/day.test.js`

**Interfaces:**
- Consumes: Tasks 1–6.
- Produces: `PRESS_PER_HOUR = [30, 31.5, 33, 37.5]` (niveaux 0 à 3 ; seul 0 est utilisé dans ce plan) ; `simulateDay(state:GameState, opts:{deliveryMinute:number}): {stock:Stock, money:number, reputation:number, report:DayReport, timeline:TimelineEvent[]}` — pure, déterministe pour `state.seed` et `state.day`.

Algorithme (à respecter, les détails restent au constructeur) :
- Graine de la journée : `createRng(state.seed*1000 + state.day)`.
- Minute par minute, de 0 à 720 : à la minute `deliveryMinute`, la commande arrive (`addDelivery`) ; au début de chaque tranche, `meltIce` avec la température de la tranche.
- Arrivées : processus de Poisson d'intensité `clientsPerHour/60` par minute.
- Pressage automatique : Camille presse en continu au rythme `PRESS_PER_HOUR` tant que le nombre de verres prêts est inférieur à `state.prepareTarget` et que le stock le permet ; chaque verre prêt porte sa minute de pressage et est perdu (`waste`) 30 minutes plus tard.
- Un client qui arrive achète si `buys` est vrai et qu'un verre prêt est disponible (le plus ancien d'abord) ; sinon il attend au plus 5 minutes (le pressage peut le servir), puis repart (`reason:'wait'` ou `'stock'` si le stock est épuisé). Un refus de prix donne `reason:'price'`.
- Réputation : +0,2 par client servi, −1 par client perdu pour attente ou rupture, −0,3 pour un refus de prix ; bornée entre 0 et 100.
- Pourboire : 10 % des clients servis laissent 0,10 à 0,50 €.
- Coûts du jour : `goods` = valeur au prix d'achat des marchandises consommées, perdues ou fondues dans la journée ; point mort = `ceil(costs.total / price)`.
- Remarques : au plus 3, choisies d'après la cause dominante (« Trop cher ! », « Elle est tiède… », « J'ai attendu longtemps ! », « Plus de verres ? », « Bien fraîche ! », « Super citronnade ! »).

- [ ] **Step 1: Write the failing test**

```js
import { initialState } from '../src/sim/game.js';   // fourni par la Task 8 ; écrire d'abord un état littéral équivalent si la Task 8 n'est pas faite
const hot={slots:[{temp:28,rain:false},{temp:31,rain:false},{temp:27,rain:false}], bulletin:null};
const rainy={slots:[{temp:16,rain:true},{temp:16,rain:true},{temp:17,rain:true}], bulletin:null};
const base=s=>({...initialState(5), ...s});
test('jour de pluie : aucune vente', () => { const r=simulateDay(base({weather:Array(62).fill(rainy)}),{deliveryMinute:0}); assert.equal(r.report.glassesSold, 0); });
test('jour chaud : des ventes, jamais plus que le stock', () => { const r=simulateDay(base({weather:Array(62).fill(hot)}),{deliveryMinute:0});
  assert.ok(r.report.glassesSold>0 && r.report.glassesSold<=50); assert.ok(r.stock.cups>=0); });
test('prix trop élevé : clients perdus pour le prix', () => { const r=simulateDay(base({weather:Array(62).fill(hot), price:9.9}),{deliveryMinute:0});
  assert.equal(r.report.glassesSold, 0); assert.ok(r.report.lostReasons.price>0); });
test('déterministe', () => { const s=base({weather:Array(62).fill(hot)}); assert.deepEqual(simulateDay(s,{deliveryMinute:0}).report, simulateDay(s,{deliveryMinute:0}).report); });
test('recette = verres vendus × prix (+ pourboires à part)', () => { const s=base({weather:Array(62).fill(hot)}), r=simulateDay(s,{deliveryMinute:0});
  assert.ok(Math.abs(r.report.revenue - r.report.glassesSold*s.price) < 1e-6); assert.ok(Math.abs(r.money - (s.money + r.report.revenue + r.report.tips)) < 1e-6); });
test('chronologie triée et bornée', () => { const r=simulateDay(base({weather:Array(62).fill(hot)}),{deliveryMinute:0});
  r.timeline.reduce((p,e)=>{ assert.ok(e.t>=p && e.t<=720); return e.t; }, 0); });
test('livraison tardive : rien à vendre avant son arrivée si le stock est vide', () => {
  const s=base({weather:Array(62).fill(hot), stock:{lemons:[], sugarKg:0, iceKg:0, cups:0}, order:{lemonsKg:2,sugarKg:1,iceKg:0,cups:100}});
  const r=simulateDay(s,{deliveryMinute:120}); assert.ok(r.timeline.filter(e=>e.type==='buy').every(e=>e.t>=120)); });
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat(sim): simulation d'une journée`.

### Task 8: État de partie, commande, enchaînement des jours, faillite, fin

**Files:** Create `src/sim/game.js`, `test/game.test.js`

**Interfaces:**
- Consumes: Tasks 2–7.
- Produces: `initialState(seed:number): GameState` (jour 1, 50 €, réputation 50, prix 1,50 €, `prepareTarget` 6, stock de départ, commande vide, météo `generateSummer(seed)`) ; `placeOrder(state, order:Order): {state, ok:boolean, reason?:'argent'}` (débite le coût au prix du jour, refuse si l'argent manque) ; `setPrice(state, input:string|number): GameState` (accepte « 1,5 », borne 0,10–9,90, arrondi au centime) ; `deliveryMinuteFor(state): number` (0, ou 60 à 180 avec une probabilité de 5 %) ; `endDay(state, result): GameState` (applique le résultat, `spoilLemons`, vide la glace, ajoute le rapport, passe au jour suivant ou `over:'finished'` après le jour 62) ; `checkBankruptcy(state): {bankrupt:boolean, reasons:string[]}` ; `finalScore(state): {revenue:number, profit:number, profitability:number, title:string}`.

Faillite : le soir, `glassesPossible(stock + commande déjà payée) === 0` et l'argent ne suffit pas à acheter de quoi faire un verre (0,025 kg de citrons, 0,01 kg de sucre, un paquet de 100 gobelets si `cups === 0`) aux prix du lendemain. Raisons proposées (au plus trois, tirées de l'historique) : stock perdu (verres non frais, citrons abîmés, glace fondue), prix trop bas (point mort jamais atteint), prix trop élevé (plus de 40 % de refus de prix), aucune glace par forte chaleur. Bénéfice = argent final − 50 € (pas de dons ni de matériel dans ce plan) ; rentabilité = bénéfice / chiffre d'affaires ; titres : bénéfice < 100 € « Jeune pousse de la digue », < 400 € « Commerçant prometteur », < 1 000 € « Entrepreneur de l'été », sinon « Le roi de la citronnade normande » **[seuils à recaler au plan 2]**.

- [ ] **Step 1: Write the failing test**

```js
test('état initial', () => { const s=initialState(1); assert.equal(s.day,1); assert.equal(s.money,50); assert.equal(s.weather.length,62); assert.equal(glassesPossible(s.stock),50); });
test('commande trop chère refusée, argent jamais négatif', () => { const s=initialState(1), r=placeOrder(s,{lemonsKg:100,sugarKg:0,iceKg:0,cups:0});
  assert.equal(r.ok,false); assert.equal(r.reason,'argent'); assert.equal(r.state.money,50); });
test('prix saisi', () => { const s=initialState(1); assert.equal(setPrice(s,'1,5').price,1.5); assert.equal(setPrice(s,'0').price,0.1);
  assert.equal(setPrice(s,'999').price,9.9); assert.equal(setPrice(s,'abc').price,1.5); assert.equal(setPrice(s,'-2').price,0.1); });
test('fin après le jour 62', () => { let s={...initialState(1), day:62}; s=endDay(s, simulateDay(s,{deliveryMinute:0})); assert.equal(s.over,'finished'); });
test('faillite expliquée', () => { const s={...initialState(1), money:0, stock:{lemons:[], sugarKg:0, iceKg:0, cups:0}};
  const b=checkBankruptcy(s); assert.equal(b.bankrupt,true); assert.ok(b.reasons.length>=1); });
test('pas de faillite au départ', () => assert.equal(checkBankruptcy(initialState(1)).bankrupt,false));
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat(sim): enchaînement des journées, faillite et fin`.

### Task 9: Sauvegarde, export, import

**Files:** Create `src/save.js`, `test/save.test.js`

**Interfaces:**
- Produces: `SAVE_KEY = 'citronnade.v1'` ; `saveGame(storage, state): boolean` (garde aussi l'instantané du jour sous `citronnade.v1.day.<n>` ; renvoie `false` sans lever d'erreur si le stockage échoue) ; `loadGame(storage): GameState|null` ; `loadDay(storage, day): GameState|null` ; `exportGame(state): string` ; `importGame(text): GameState` (lève `Error('Fichier de partie invalide')` si la version ou la forme ne conviennent pas).

- [ ] **Step 1: Write the failing test**

```js
const mem=()=>{ const m=new Map(); return {getItem:k=>m.has(k)?m.get(k):null, setItem:(k,v)=>m.set(k,String(v)), removeItem:k=>m.delete(k)}; };
test('aller-retour', () => { const st=mem(), s=initialState(4); assert.equal(saveGame(st,s),true); assert.deepEqual(loadGame(st),s); });
test('instantané par jour', () => { const st=mem(), s={...initialState(4), day:3}; saveGame(st,s); assert.equal(loadDay(st,3).day,3); });
test('stockage indisponible : pas d\'exception', () => { const broken={getItem(){throw new Error('x')}, setItem(){throw new Error('x')}};
  assert.equal(saveGame(broken, initialState(1)), false); assert.equal(loadGame(broken), null); });
test('export/import', () => { const s=initialState(8); assert.deepEqual(importGame(exportGame(s)), s); assert.throws(()=>importGame('{"version":9}'), /invalide/); });
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat: sauvegarde locale, export et import`.

### Task 10: Rendu de la digue et des passants

**Files:** Create `src/render/scene.js`

**Interfaces:**
- Consumes: globaux de `src/engine/` (`T`, `M`, `STAND_M`, `BEACH_S`, `SIGN`, `render3d`, `person`, `camille`, `rndPerson`, `hud3`, `RW`, `RH`) ; `TimelineEvent` (Task 7).
- Produces: `createScene(canvas:HTMLCanvasElement): {setDay(weather:DayWeather, standLevel:number): void, setTimeline(events:TimelineEvent[]): void, draw(minute:number): void}`.

Décisions :
- Caméra de jeu fixe `{pos:[9,6.5,-3], target:[-8,0.3,12], fov:58}` (vue de jeu des maquettes). Le décor (sans passants) est rendu une fois par `setDay` dans un canevas hors écran ; `draw` le recopie puis dessine les sprites triés par profondeur.
- Le ciel et la teinte suivent la tranche en cours (ensoleillé, nuageux, pluie avec gouttes) en réutilisant les teintes de `cdc/maquettes/galerie3d.html` (`TINT`).
- Chaque client de la chronologie marche depuis un bord de la promenade (`x` = ±40, `z` aléatoire entre 0,5 et 8) jusqu'à la file devant le stand (`x` = −1,8 − 1,2 × rang, `z` = 1,8), reste jusqu'à son `buy` ou son `leave`, puis repart ; vitesse 1,2 m/s ; Camille reste derrière la table (`[-1.3,0,4.3]`). Projection des positions par `T.project` ; échelle des sprites par la règle de `poly3d.js` (`cam.f × hauteur / profondeur`).
- Les clients qui achètent repartent avec un gobelet (`cup:true`) ; une bulle de remarque (Task 7, `remarks`) s'affiche 3 s au-dessus d'un client qui part.
- Le stand du niveau 0 (table pliante) n'existe pas encore en 3D : utiliser `STAND_M` (stand de la maquette) dans ce plan ; le plan 2 modélise les six niveaux.

- [ ] **Step 1:** implémenter `createScene` ; brancher provisoirement dans `src/main.js` une chronologie factice de 20 clients.
- [ ] **Step 2: Vérifier** en ouvrant `index.html` (et par capture headless Edge : `msedge --headless --screenshot --virtual-time-budget=8000 --allow-file-access-from-files`) : la digue s'affiche, les clients marchent jusqu'à la file puis repartent, aucune erreur en console, au moins 30 images par seconde mesurées par `performance.now()` sur 5 s.
- [ ] **Step 3: Commit** `feat(render): digue 3D et passants animés`.

### Task 11: Interface, boucle de jeu et équilibrage

**Files:** Create `src/ui/hud.js`, `src/ui/panels.js`, `tools/simulate-summer.js` ; Modify `src/main.js`, `style.css`, `index.html`

**Interfaces:**
- Consumes: Tasks 2–10.
- Produces: `createHud(root:HTMLElement): {update(state, partialReport, minute):void}` ; `showTitle(root):Promise<void>` ; `showEvening(root, state, bulletinLines, prices):Promise<{order:Order, price:string, prepareTarget:number}>` ; `showReport(root, report):Promise<void>` ; `showBankruptcy(root, reasons):Promise<'restart'|'reload'>` ; `showEnd(root, score):Promise<void>`.

Décisions :
- Phases : titre (le premier toucher active le son plus tard) → matin (livraison) → journée animée (5 min réelles ; `minute += dt / 300000 × 720`, `dt` plafonné à 100 ms ; boutons pause et avance rapide ×4) → à 17 h, pause automatique et panneau du soir (bulletin du lendemain + commande + prix + verres à préparer d'avance), validé avant 18 h → fin de journée → bilan → sauvegarde → jour suivant.
- Bandeau d'état en haut à gauche : jour, date (`formatDate`), température de la tranche, argent. Tableau de bord en haut à droite, mis à jour à chaque événement `buy` : recette, verres vendus, clients perdus, citrons/sucre/gobelets/glace restants, pourboires, barre de point mort (`breakEvenGlasses`) qui passe au vert une fois franchie. Voyant d'alerte s'il reste moins de 10 verres possibles ou pas de glace au-dessus de 26 °C.
- Panneau du soir : les quatre lignes de `bulletinText` avec pictogrammes (flèche de pression, drapeau de vent, nuage, vagues), prix du primeur du lendemain, champs de commande (citrons et glace en kg, sucre en kg, gobelets par 100) avec total et argent restant, bouton « Commander » désactivé si l'argent manque ; champ prix (virgule acceptée, voir Review Focus 1).
- Bilan : recette, coûts du jour, bénéfice du jour, verres vendus, clients perdus par cause, pertes (verres non frais, citrons, glace), remarques des clients.
- Si `saveGame` renvoie `false`, un bandeau signale « La partie ne pourra pas être sauvegardée sur cet appareil ».
- Équilibrage : `tools/simulate-summer.js` joue 62 jours sans interface avec une stratégie simple (commande pour 1,2 fois les ventes de la veille, glace si le bulletin annonce une pression en hausse, prix = prix de référence) et imprime l'argent jour par jour. Ajuster `BASE_CLIENTS_PER_HOUR` pour qu'avec cette stratégie l'argent final soit entre 300 et 800 € (le plan 2 ajoute les investissements).

- [ ] **Step 1:** implémenter `hud.js`, `panels.js`, la boucle dans `main.js`.
- [ ] **Step 2:** `node tools/simulate-summer.js 1 2 3` — Expected : trois étés sans `NaN`, argent final entre 300 et 800 € ; sinon ajuster `BASE_CLIENTS_PER_HOUR` et relancer `npm test`.
- [ ] **Step 3: Vérifier** dans le navigateur : jouer les jours 1 à 3 (commande, prix, journée, bilan), recharger la page et retrouver le jour 3 ; saisir « 1,5 », « abc », « 0 » dans le prix ; commander plus que l'argent disponible ; passer l'onglet en arrière-plan 1 minute puis revenir (pas de saut de journée) ; forcer un jour de pluie (graine de test) et vérifier zéro vente.
- [ ] **Step 4:** `npm test` — tous PASS.
- [ ] **Step 5: Commit** `feat: interface, boucle de jeu et équilibrage du socle`.

---

## Laissé au constructeur

- Mise en page exacte des panneaux et du tableau de bord (dans l'esprit des maquettes, lisible au doigt).
- Forme exacte des courbes de météo et des tirages, dans les bornes fixées.
- Découpage interne de `day.js` (fonctions auxiliaires).
