# Citronnade — plan de la V1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** la V1 du cahier des charges (§ 21) : un été complet jouable dans le navigateur — bulletin, commande, prix sur l'ardoise, vente animée sur la digue en 3D, équipements, paiements, publicité, bilan, conseil et rappel du soir, tombée de la nuit, 32 animations, bruitages, sauvegarde, faillite, couverture du magazine, rejouer l'été et parcours rapide.

**Architecture:** la simulation est un ensemble de modules ES purs (`src/sim/`), sans DOM, testés avec `node --test`. Une journée est simulée d'avance minute par minute et produit un rapport et une chronologie d'événements que le rendu rejoue en temps réel. Le rendu reprend les moteurs des maquettes (`cdc/maquettes/`) : décor 3D précalculé dans un canevas hors écran à chaque changement de lumière, puis sprites (clients, Camille, animations) dessinés à chaque image. L'interface (barre de suivi, téléphone, panneaux du soir, bilan, magazine) est en HTML/CSS par-dessus le canevas.

**Tech Stack:** JavaScript (modules ES), canvas 2D, HTML/CSS, Web Audio, `node --test` (Node 24, aucune dépendance), GitHub Pages.

**Spec:** `cdc/cahier-des-charges.md` (finalisé, § 21 pour le périmètre de la V1) ; annexes `cdc/animations-passants.md`, `cdc/repliques.md`, `cdc/maquettes/` (notamment `nouveautes.html`, `digue3d.html`, `matin.html`, `objets.html`).

Hors V1 (plans suivants) : actions suggérées en journée, événements du calendrier et annonces de la veille, Jour spécial, jours gris et mini-jeux, Business Intelligence, défis (V2) ; drone, aéronavale, grands événements, catalogue complet (V3).

## Global Constraints

- JavaScript sans bibliothèque ni outil de build ; modules ES chargés par `index.html` ; GitHub Pages, dépôt public, jeu en ligne seulement.
- Aucune dépendance npm ; `package.json` sert uniquement au script de test.
- Été 2027 : jour 1 = jeudi 1er juillet, jour 62 = mardi 31 août.
- Journée de vente 9 h – 21 h, 5 minutes réelles (une heure = 25 s) ; tranches météo 9–13 h, 13–17 h, 17–21 h. Pause automatique pendant le bulletin et l'écran de commande.
- Départ : 50 € ; 2 kg de citrons, 1 kg de sucre, 50 gobelets ; table pliante (niveau 0), chaise, presse manuel ; pas d'ardoise ; le jour 1, M. Ranvel offre 3 kg de glace.
- Recette : 1 kg de citrons = 40 verres × (1 + gain de jus de la presse) ; 10 g de sucre et un gobelet (ou un verre de luxe) par verre ; 1 kg de glace refroidit 10 verres (50 avec le frigo du triporteur, sans fonte).
- Pertes : verre pressé perdu après 30 minutes ; citrons après 3 jours ; glace −10 % par tranche au-dessus de 26 °C, −20 % au-dessus de 32 °C, perdue le soir ; verres de luxe 2 % de casse par jour.
- Demande par tranche : nulle sous la pluie ou sous 18 °C ; modérée 18–26 °C ; importante 26–32 °C ; exceptionnelle au-dessus de 32 °C.
- Clients = population de base × météo × calendrier (week-end ×1,2 ; 14 juillet ×1,45) × saison × (1 + somme des bonus d'équipement) × publicité × réputation × hasard. Bonus d'équipement additionnés (stand 0/5/10/20/30/40 %, TPE +30 %, téléphone +15 %), le reste multiplié.
- Prix de référence : 1,50 € + chaleur (26–29 °C +0,40 ; 29–32 °C +0,70 ; > 32 °C +1,00) + stand (0 / 0,10 / 0,30 / 0,60 / 1,00 / 1,50) + verres de luxe 0,50 + caisse 0,20 + réputation ; chaque client a un prix maximal tiré autour ; étrangers 15 % (juillet) ou 25 % (août), prix maximal +20 %, parfois deux verres ; citronnade tiède −30 %.
- Réputation de 0 à 100, départ 50, ±20 % de clients ; un client attend au plus 3 minutes.
- Primeur : moyennes citrons 3 €/kg, sucre 1,50 €/kg, glace 1 €/kg, gobelets 5 € les 100, ±20 % par jour, légère hausse en août ; commande avant 18 h, livraison 9 h, retard possible 10–12 h.
- Unités de commande : citrons, sucre, glace au kg, gobelets par 100, boutons + et −. Prix sur l'ardoise : + et −, pas de 0,10 €, de 0,50 € à 6,00 €.
- Équipements (§ 11, § 12), paiements, publicité (§ 13) : valeurs exactes des tableaux du CDC ; achats du soir livrés le lendemain ; matériel non revendable.
- Été équilibré : 10 à 18 tranches à demande importante ou exceptionnelle sur 186, jamais plus de 4 jours de pluie d'affilée, au moins 2 beaux jours par semaine.
- Bulletin à 17 h, quatre indices (pression, vent, nuages, mer), juste environ 9 fois sur 10, jamais « il fera beau ».
- Pourboires : 10 % des clients, 0,20 à 1 €. Dons : 4 à 6 dans l'été, 10 à 30 €.
- Bénéfice final = argent + 50 % de la valeur du matériel − 50 € − dons ; titres du magazine : < 2 000 € « Jeune pousse de la digue », < 3 700 € « Commerçant prometteur », < 5 000 € « Entrepreneur de l'été », sinon « Le roi de la citronnade normande ».
- Textes en français, courts : bulles de 2 lignes au plus, messages de l'oncle Franz de 3 lignes au plus ; Camille est un garçon ; aucune marque réelle.
- Sauvegarde `localStorage`, une seule partie par appareil, instantané par jour, export et import en fichier.
- Cible : tablette récente à 30 images par seconde ; moins de passants sur un appareil lent ; paysage, invitation à tourner l'appareil en portrait.

## Review Focus

1. **Achat ou commande plus cher que l'argent disponible** : refusé ou réduit, l'argent ne devient jamais négatif, même en cumulant commande, équipement et publicité le même soir.
2. **`localStorage` indisponible** (navigation privée, stockage plein) : le jeu fonctionne et prévient que la partie ne sera pas sauvegardée.
3. **Onglet en arrière-plan puis repris** : le temps de jeu n'avance pas par bonds ; pas de temps par image plafonné.
4. **Rupture de stock en pleine tranche** : clients suivants perdus pour rupture, aucun stock négatif, la vente reprend après une livraison tardive.
5. **Prix aux bornes** (0,50 € et 6,00 €, appuis répétés sur + ou −, prix avec les centimes flottants) : le prix reste dans les bornes, toujours un multiple exact de 0,10 €, jamais `NaN`.

---

## File Structure

```
index.html, style.css, package.json
src/sim/rng.js          générateur à graine
src/sim/calendar.js     dates 2027, week-end, 14 juillet, saison, format
src/sim/weather.js      été équilibré, classes de demande, bulletin
src/sim/economy.js      prix du primeur, coût d'une commande
src/sim/stock.js        recette, gain de jus, consommation, pertes, livraison
src/sim/catalog.js      stands, presses, verres de luxe, caisse, TPE, téléphone, publicités : prix et effets
src/sim/demand.js       clients potentiels, prix de référence, tirage d'un client
src/sim/day.js          journée minute par minute → rapport + chronologie
src/sim/game.js         état, commande, achats, publicité, fin de journée, dons, faillite, score, nouvel été
src/sim/advisor.js      conseil du soir de l'oncle Franz, aide des cinq premiers jours, liste du soir
src/save.js             sauvegarde, instantanés, records, export, import
src/render/scene.js     décor 3D, lumière du jour et nuit, clients, Camille, stands des six niveaux
src/render/anims.js     les 32 animations de la V1, plans rapprochés (ardoise), jour 1
src/ui/hud.js           bandeau d'état, barre de suivi repliée/dépliée, ardoise (prix), voyants
src/ui/phone.js         téléphone : messages, liste du soir, conseil avec bouton
src/ui/panels.js        titre et crédits, soirée (bulletin, commande, achats, publicité), bilan, bascule de date, faillite, magazine
src/audio.js            jingle, vagues, mouettes, caisse, coupure du son
src/main.js             boucle, phases, pause, avance rapide, parcours rapide
src/engine/             copies des moteurs des maquettes (scripts classiques, globaux)
test/*.test.js          tests de src/sim/ et src/save.js
tools/simulate-summer.js  étés sans interface, profils de joueurs, calage
```

## Shared types

Documentés en JSDoc dans `src/sim/game.js` :

```js
/** @typedef {{temp:number, rain:boolean}} Slot */
/** @typedef {{pressure:'hausse'|'stable'|'baisse', wind:0|1|2|3|4, clouds:'cumulus'|'cirrus'|'stratus'|'cumulonimbus', sea:'calme'|'peu agitée'|'agitée'}} Bulletin */
/** @typedef {{slots:[Slot,Slot,Slot], bulletin:Bulletin}} DayWeather   // bulletin = prévision de CE jour, lue la veille */
/** @typedef {{lemonsKg:number, sugarKg:number, iceKg:number, cups100:number}} Order */
/** @typedef {{lemons:{kg:number, day:number}[], sugarKg:number, iceKg:number, cups:number, luxe:number}} Stock */
/** @typedef {{stand:0|1|2|3|4|5, press:'main'|'manivelle'|'colonne'|'electrique', caisse:boolean, tpe:boolean, phone:boolean}} Equipment */
/** @typedef {{type:'tracts100'|'tracts600'|'affiches'|'sandwich'|'voiture'|'avion', day:number, eff:number}} Ad */
/** @typedef {{day:number, revenue:number, glassesSold:number, clientsLost:number, lostReasons:{price:number, stock:number, wait:number},
 *   tips:number, fees:number, costs:{goods:number, ads:number, fees:number, total:number}, breakEvenGlasses:number,
 *   wasted:{glasses:number, lemonsKg:number, iceKg:number, luxe:number}, reputationEnd:number,
 *   remarks:{kind:'compliment'|'reproche', text:string}[], deliveryMinute:number, perHour:number[]}} DayReport */
/** @typedef {{t:number, type:'arrive'|'buy'|'leave'|'press'|'waste'|'delivery'|'tip'|'ask', clientId?:number, foreign?:boolean,
 *   qty?:number, pay?:'cash'|'card'|'phone', reason?:'price'|'stock'|'wait'}} TimelineEvent   // t = minutes depuis 9 h (0..720) */
/** @typedef {{version:2, seed:number, day:number, money:number, reputation:number, price:number, prepareTarget:number, slate:boolean,
 *   stock:Stock, order:Order, equipment:Equipment, pending:string[], ads:Ad[], equipmentValue:number, gifts:number,
 *   weather:DayWeather[], history:DayReport[], messages:{day:number, from:string, text:string}[], over:null|'bankrupt'|'finished'}} GameState */
```

---

### Task 1: Squelette et générateur aléatoire

**Files:** Create `package.json`, `index.html`, `style.css`, `src/main.js`, `src/sim/rng.js`, `test/rng.test.js`, `src/engine/{moteur,personnages,poly3d,monde3d}.js` (copies de `cdc/maquettes/`) ; Modify `CLAUDE.md`.

**Interfaces:** Produces `createRng(seed:number): () => number` (mulberry32, [0,1)) ; `randInt(rng, min, max)` (bornes incluses) ; `gauss(rng): number` (loi normale centrée réduite).

- [ ] **Step 1: Write the failing test** `test/rng.test.js`

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createRng, randInt, gauss } from '../src/sim/rng.js';
test('même graine, même suite', () => { const a=createRng(42), b=createRng(42); for(let i=0;i<5;i++) assert.equal(a(), b()); });
test('valeurs dans [0,1)', () => { const r=createRng(7); for(let i=0;i<1000;i++){ const v=r(); assert.ok(v>=0 && v<1); } });
test('randInt bornes incluses', () => { const r=createRng(1), seen=new Set(); for(let i=0;i<500;i++) seen.add(randInt(r,1,3)); assert.deepEqual([...seen].sort(), [1,2,3]); });
test('gauss centrée', () => { const r=createRng(3); let s=0; for(let i=0;i<5000;i++) s+=gauss(r); assert.ok(Math.abs(s/5000)<0.05); });
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL (module introuvable).
- [ ] **Step 3: Implement.** `package.json` = `{"name":"citronnade","private":true,"type":"module","scripts":{"test":"node --test"}}`. `index.html` : `<canvas id="scene" width="960" height="540">`, `<div id="ui">`, `style.css`, les quatre moteurs en scripts classiques, puis `<script type="module" src="src/main.js">` ; `main.js` affiche « Citronnade ». Moteurs copiés sans modification.
- [ ] **Step 4: Run** `npm test` — 4 PASS ; `index.html` ouvert sans erreur en console.
- [ ] **Step 5:** section « Commandes » dans `CLAUDE.md` (`npm test`, `node --test test/<fichier>.test.js`, ouvrir `index.html`, `node tools/simulate-summer.js`) et mise à jour de « État du dépôt » ; commit `chore: squelette du jeu`.

### Task 2: Calendrier

**Files:** Create `src/sim/calendar.js`, `test/calendar.test.js`

**Interfaces:** Produces `DAYS = 62` ; `dateOfDay(day): {month:7|8, date:number, weekday:0..6}` (0 = dimanche) ; `isWeekend(day)` ; `calendarFactor(day): number` ; `seasonFactor(day): number` ; `formatDate(day): string` ; `longDate(day): string` (« Jeudi 1er juillet »).

Saison (CDC § 5, population de l'été) : 15 000 le 1er juillet, 25 000 du 14 juillet au 15 août, 12 000 le 31 août, interpolation linéaire entre ces dates ; `seasonFactor = population / 25 000`.

- [ ] **Step 1: Write the failing test**

```js
test('jour 1 = jeudi 1er juillet', () => assert.deepEqual(dateOfDay(1), {month:7, date:1, weekday:4}));
test('jour 62 = mardi 31 août', () => assert.deepEqual(dateOfDay(62), {month:8, date:31, weekday:2}));
test('week-end', () => { assert.equal(isWeekend(3), true); assert.equal(isWeekend(5), false); });
test('14 juillet ×1,45 seul ; 15 août = week-end seul', () => { assert.equal(calendarFactor(14), 1.45); assert.equal(calendarFactor(15), 1); assert.equal(calendarFactor(46), 1.2); });
test('saison', () => { assert.equal(seasonFactor(1), 0.6); assert.equal(seasonFactor(20), 1); assert.equal(seasonFactor(62), 0.48); assert.ok(seasonFactor(7)>0.6 && seasonFactor(7)<1); });
test('formats', () => { assert.equal(formatDate(1), 'JEU 1 JUIL'); assert.equal(formatDate(46), 'DIM 15 AOUT'); assert.equal(longDate(1), 'Jeudi 1er juillet'); assert.equal(longDate(9), 'Vendredi 9 juillet'); });
```

- [ ] **Step 2–4:** run (FAIL), implement (règle des fériés du § 4 selon le jour de la semaine), run (PASS). **Step 5: Commit** `feat(sim): calendrier de l'été 2027`.

### Task 3: Été équilibré et bulletin

**Files:** Create `src/sim/weather.js`, `test/weather.test.js`

**Interfaces:** Consumes `createRng`, `gauss`. Produces `generateSummer(seed): DayWeather[]` ; `demandClass(slot): 0|1|2|3` ; `isBalanced(summer): boolean` ; `truthOf(day): Bulletin` ; `bulletinText(b): string[]` (4 lignes).

Modèle (repris de la simulation du CDC) : anomalie de température AR(1) `a = 0,7 a + 2,4 × gauss` ; maximum du jour `21,5 + (1 entre les jours 19 et 49) + a` ; tranches à −2,5 / +0,5 / −1 °C du maximum, ± bruit d'1 °C ; jour de pluie avec probabilité `0,28 + (21,5 − T) × 0,04` bornée à [0,05 ; 0,7] (pluie sur chaque tranche à 65 %), sinon averse isolée à 6 %. `generateSummer` retire tant que `isBalanced` est faux (au plus 300 essais, puis garde le dernier). `truthOf` : chaud et sec → hausse, vent 1, cumulus, calme ; doux → stable, 2, cumulus, peu agitée ; frais ou averses → baisse, 3, cirrus, peu agitée ; pluie → baisse, 4, stratus ou cumulonimbus, agitée. Le bulletin publié vaut `truthOf` dans 90 % des cas, sinon un type voisin.

- [ ] **Step 1: Write the failing test**

```js
const S=generateSummer(123);
test('62 jours de 3 tranches, déterministe', () => { assert.equal(S.length, 62); assert.deepEqual(generateSummer(123), S); });
test('classes', () => { assert.equal(demandClass({temp:30,rain:true}),0); assert.equal(demandClass({temp:17.9,rain:false}),0); assert.equal(demandClass({temp:18,rain:false}),1);
  assert.equal(demandClass({temp:26,rain:false}),1); assert.equal(demandClass({temp:26.1,rain:false}),2); assert.equal(demandClass({temp:32.1,rain:false}),3); });
test('été équilibré', () => { for(let s=1;s<=30;s++){ const w=generateSummer(s); assert.equal(isBalanced(w), true);
  const good=w.flatMap(d=>d.slots).filter(x=>demandClass(x)>=2).length; assert.ok(good>=10 && good<=18); } });
test('bulletin juste environ 9 fois sur 10', () => { let ok=0,n=0; for(let s=1;s<=20;s++) generateSummer(s).forEach(d=>{ n++; if(JSON.stringify(d.bulletin)===JSON.stringify(truthOf(d))) ok++; }); assert.ok(ok/n>0.82 && ok/n<0.97); });
test('jamais « beau »', () => S.forEach(d=>bulletinText(d.bulletin).forEach(l=>assert.ok(!/beau/i.test(l)))));
```

- [ ] **Step 2–4:** run, implement (`bulletinText` : « PRESSION : EN HAUSSE », « VENT : FORCE 1 », « NUAGES : PETITS NUAGES RONDS (CUMULUS) », « MER : CALME »), run. **Step 5: Commit** `feat(sim): été équilibré et bulletin marine`.

### Task 4: Prix du primeur et commande

**Files:** Create `src/sim/economy.js`, `test/economy.test.js`

**Interfaces:** Produces `SUPPLY_MEAN = {lemonsKg:3, sugarKg:1.5, iceKg:1, cups100:5}` ; `supplierPrices(seed, day, hot:boolean)` (±20 %, +5 % en août, +5 % si `hot`) ; `orderCost(order, prices): number` (au centime).

- [ ] **Step 1: Write the failing test**

```js
test('prix du jour bornés', () => { for(let d=1;d<=62;d++){ const p=supplierPrices(9,d,true); for(const k in SUPPLY_MEAN) assert.ok(p[k]>=SUPPLY_MEAN[k]*0.8-1e-9 && p[k]<=SUPPLY_MEAN[k]*1.2*1.1+1e-9); } });
test('déterministe', () => assert.deepEqual(supplierPrices(9,5,false), supplierPrices(9,5,false)));
test('coût', () => assert.equal(orderCost({lemonsKg:2,sugarKg:1,iceKg:10,cups100:1},{lemonsKg:3,sugarKg:1.5,iceKg:1,cups100:5}), 22.5));
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat(sim): prix du primeur`.

### Task 5: Stock, recette, pertes

**Files:** Create `src/sim/stock.js`, `test/stock.test.js`

**Interfaces:** Produces `glassesPerKg(press): number` (main 40, manivelle 44, colonne 48, electrique 52) ; `glassesPossible(stock, press): number` (hors glace ; verres de luxe ≥ 1 dispensent de gobelets) ; `consumeGlass(stock, press, iced:boolean, frigo:boolean): Stock` (citrons les plus anciens d'abord ; glace 0,1 kg ou 0,02 kg avec frigo) ; `spoilLemons(stock, today): {stock, lostKg}` (perdus le 4e jour) ; `meltIce(stock, temp, frigo): {stock, lostKg}` ; `breakLuxe(stock): {stock, lost}` (2 %, arrondi inférieur, au moins 0) ; `addDelivery(stock, order, today): Stock` ; `START_STOCK = {lemons:[{kg:2,day:1}], sugarKg:1, iceKg:3, cups:50, luxe:0}`.

- [ ] **Step 1: Write the failing test**

```js
test('départ : 50 verres (gobelets)', () => assert.equal(glassesPossible(START_STOCK,'main'), 50));
test('gain de jus', () => { const s={lemons:[{kg:1,day:1}], sugarKg:9, iceKg:0, cups:999, luxe:0};
  assert.equal(glassesPossible(s,'main'),40); assert.equal(glassesPossible(s,'colonne'),48); assert.equal(glassesPossible(s,'electrique'),52); });
test('verres de luxe : pas de gobelet consommé', () => { const s=consumeGlass({...START_STOCK, luxe:50}, 'main', true, false); assert.equal(s.cups, 50); });
test('frigo : 50 verres par kg et pas de fonte', () => { assert.ok(Math.abs(consumeGlass(START_STOCK,'main',true,true).iceKg-2.98)<1e-9); assert.equal(meltIce({...START_STOCK,iceKg:10},33,true).lostKg,0); });
test('fonte', () => { assert.equal(meltIce({...START_STOCK,iceKg:10},25,false).lostKg,0); assert.ok(Math.abs(meltIce({...START_STOCK,iceKg:10},28,false).lostKg-1)<1e-9); assert.ok(Math.abs(meltIce({...START_STOCK,iceKg:10},33,false).lostKg-2)<1e-9); });
test('citrons perdus le 4e jour', () => { const r=spoilLemons({...START_STOCK, lemons:[{kg:2,day:1},{kg:1,day:3}]}, 4); assert.equal(r.lostKg,2); });
test('jamais négatif', () => { let s={lemons:[{kg:0.025,day:1}], sugarKg:0.01, iceKg:0, cups:1, luxe:0}; s=consumeGlass(s,'main',false,false);
  assert.equal(glassesPossible(s,'main'),0); assert.ok(s.sugarKg>=0 && s.cups>=0 && s.lemons.every(l=>l.kg>=0)); });
```

- [ ] **Step 2–4:** run, implement (masses arrondies à 1e-6), run. **Step 5: Commit** `feat(sim): stock et pertes`.

### Task 6: Catalogue des équipements et de la publicité

**Files:** Create `src/sim/catalog.js`, `test/catalog.test.js`

**Interfaces:** Produces `STANDS` (tableau de 6 : `{name, cost, readyMax, lemonsKgMax, clientBonus, refBonus}` = valeurs du § 11 : coûts 0/40/150/400/900/2500, verres prêts 30/50/80/120/180/250, citrons 5/8/12/18/25/35 kg, clients 0/0,05/0,10/0,20/0,30/0,40, référence 0/0,10/0,30/0,60/1,00/1,50) ; `PRESSES = {main:{cost:0,perHour:30}, manivelle:{cost:15,perHour:40}, colonne:{cost:40,perHour:50}, electrique:{cost:90,perHour:70, needsStand:5}}` ; `ITEMS = {luxe:{cost:60, qty:50}, caisse:{cost:250}, tpe:{cost:450}, phone:{cost:0}}` ; `ADS = {tracts100:{cost:10, boost:[0.10], slots:3}, tracts600:{cost:30, boost:[0.25], slots:3}, affiches:{cost:100, boost:[0.15,0.12,0.09,0.06,0.03], slots:3}, sandwich:{cost:200, boost:[0.20], slots:3}, voiture:{cost:600, boost:[0.35], slots:2}, avion:{cost:1000, boost:[0.60], slots:1}}` ; `equipmentBonus(eq): number` ; `refBonus(eq, luxe:number): number` ; `adMultiplier(ads, day, slot): number` ; `canBuy(state, item): {ok:boolean, reason?:'argent'|'deja'|'niveau'}`.

`slots` = nombre de tranches couvertes, à partir de la dernière (voiture : 13–21 h ; avion : 17–21 h). Un même support acheté plusieurs fois pour le même jour : `eff = 0,7^(rang)`. Un stand s'achète dans l'ordre (niveau courant + 1).

- [ ] **Step 1: Write the failing test**

```js
const eq={stand:5, press:'main', caisse:false, tpe:true, phone:true};
test('bonus additionnés', () => assert.ok(Math.abs(equipmentBonus(eq)-0.85)<1e-9));
test('prix de référence', () => assert.ok(Math.abs(refBonus({...eq, caisse:true}, 50)-(1.5+0.5+0.2))<1e-9));
test('affiches décroissantes', () => { const a=[{type:'affiches', day:3, eff:1}]; assert.ok(Math.abs(adMultiplier(a,3,0)-1.15)<1e-9); assert.ok(Math.abs(adMultiplier(a,7,0)-1.03)<1e-9); assert.equal(adMultiplier(a,8,0),1); });
test('voiture : deux dernières tranches', () => { const a=[{type:'voiture', day:3, eff:1}]; assert.equal(adMultiplier(a,3,0),1); assert.ok(Math.abs(adMultiplier(a,3,1)-1.35)<1e-9); });
test('stand dans l\'ordre, presse électrique avec le triporteur', () => {
  assert.equal(canBuy({money:999, equipment:{stand:0,press:'main'}}, 'stand2').reason, 'niveau');
  assert.equal(canBuy({money:999, equipment:{stand:3,press:'main'}}, 'electrique').reason, 'niveau');
  assert.equal(canBuy({money:10, equipment:{stand:0,press:'main'}}, 'stand1').reason, 'argent'); });
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat(sim): catalogue des équipements et de la publicité`.

### Task 7: Demande et décision d'achat

**Files:** Create `src/sim/demand.js`, `test/demand.test.js`

**Interfaces:** Consumes Tasks 2, 3, 6. Produces `CLASS_FACTOR = [0,1,2,3]` ; `BASE_POTENTIAL_PER_HOUR = 4` **[Hypothèse, calée en Task 12]** ; `potentialPerHour(slot, day, slotIndex, state): number` (formule des Global Constraints ; auvent : +10 % au-dessus de 26 °C pour un stand ≥ 2) ; `heatBonus(temp): number` ; `referencePrice(slot, state): number` (+ (réputation − 50)/50 × 0,30 €) ; `drawClient(rng, ref, month): {maxPrice, foreign, qty}` (prix maximal `ref × exp(0,25 × gauss)`, ×1,2 pour un étranger, 2 verres pour un étranger sur cinq) ; `buys(client, price, iced): boolean`.

- [ ] **Step 1: Write the failing test**

```js
const st={reputation:50, equipment:{stand:0,press:'main',caisse:false,tpe:false,phone:false}, stock:{luxe:0}, ads:[]};
test('pluie ou froid : personne', () => { assert.equal(potentialPerHour({temp:30,rain:true},6,0,st),0); assert.equal(potentialPerHour({temp:16,rain:false},6,0,st),0); });
test('chaleur et week-end', () => { assert.ok(potentialPerHour({temp:30,rain:false},20,0,st) > potentialPerHour({temp:22,rain:false},20,0,st));
  assert.ok(potentialPerHour({temp:22,rain:false},24,0,st) > potentialPerHour({temp:22,rain:false},26,0,st)); });
test('paliers de chaleur', () => { assert.equal(heatBonus(26),0); assert.equal(heatBonus(27),0.4); assert.equal(heatBonus(30),0.7); assert.equal(heatBonus(33),1); });
test('référence de départ', () => assert.equal(referencePrice({temp:22,rain:false},st), 1.5));
test('achat', () => { const c={maxPrice:2, foreign:false, qty:1}; assert.equal(buys(c,2,true),true); assert.equal(buys(c,2.1,true),false); assert.equal(buys(c,1.5,false),false); });
test('moitié des clients achètent au prix de référence', () => { const r=createRng(5); let n=0; for(let i=0;i<4000;i++) if(drawClient(r,1.5,7).maxPrice>=1.5) n++; assert.ok(n/4000>0.5 && n/4000<0.6); });
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat(sim): demande et prix`.

### Task 8: Simulation d'une journée

**Files:** Create `src/sim/day.js`, `test/day.test.js`

**Interfaces:** Consumes Tasks 1–7. Produces `simulateDay(state, opts:{deliveryMinute:number}): {stock, money, reputation, report:DayReport, timeline:TimelineEvent[]}` — pure, déterministe pour `state.seed` et `state.day`.

Algorithme :
- Graine `createRng(state.seed * 1000 + state.day)`. Minute par minute de 0 à 720 ; à `deliveryMinute`, `addDelivery` ; au début de chaque tranche, `meltIce`.
- Arrivées : Poisson d'intensité `potentialPerHour / 60` par minute ; chaque client tire son moyen de paiement (TPE : carte à 60 % ; sinon téléphone à 12 % si `phone` ; sinon espèces).
- Pressage automatique au rythme `PRESSES[press].perHour`, tant que les verres prêts sont sous `min(prepareTarget, STANDS[stand].readyMax)` et que le stock le permet ; un verre prêt est perdu 30 minutes après son pressage.
- Un client achète si `buys` est vrai et qu'un verre est prêt ; sinon il attend au plus 3 minutes, puis part (`wait`, ou `stock` si le stock est épuisé). Refus de prix : `price`. Le jour 1, tant que `state.slate` est faux et avant la minute 300, chaque client émet d'abord un événement `ask` (« C'est combien ? ») et son service prend 1 minute de plus.
- Réputation : +0,2 par client servi, −1 par client perdu pour attente ou rupture, −0,3 par refus de prix ; bornée [0, 100].
- Pourboires : 10 % des clients servis, 0,20 à 1 €. Frais : 1 % des paiements par carte, 2 % par téléphone.
- Coûts du jour = marchandises consommées ou perdues (au prix d'achat) + publicité du jour + frais ; point mort = `ceil(costs.total / price)` ; `perHour` = verres vendus par heure (12 valeurs).
- Remarques : au plus 3, selon la cause dominante (« Trop cher ! », « Elle est tiède… », « J'ai attendu longtemps ! », « Plus de verres ? », « Bien fraîche ! », « Super stand ! »).

- [ ] **Step 1: Write the failing test**

```js
import { initialState } from '../src/sim/game.js';
const hot={slots:[{temp:28,rain:false},{temp:31,rain:false},{temp:27,rain:false}], bulletin:null};
const rainy={slots:[{temp:16,rain:true},{temp:16,rain:true},{temp:17,rain:true}], bulletin:null};
const base=s=>({...initialState(5), day:6, slate:true, ...s});
test('pluie : aucune vente', () => assert.equal(simulateDay(base({weather:Array(62).fill(rainy)}),{deliveryMinute:0}).report.glassesSold, 0));
test('chaud : ventes bornées par le stock', () => { const r=simulateDay(base({weather:Array(62).fill(hot)}),{deliveryMinute:0}); assert.ok(r.report.glassesSold>0 && r.report.glassesSold<=50); assert.ok(r.stock.cups>=0); });
test('prix 6 € : refus de prix', () => { const r=simulateDay(base({weather:Array(62).fill(hot), price:6}),{deliveryMinute:0}); assert.ok(r.report.lostReasons.price > r.report.glassesSold); });
test('déterministe', () => { const s=base({weather:Array(62).fill(hot)}); assert.deepEqual(simulateDay(s,{deliveryMinute:0}).report, simulateDay(s,{deliveryMinute:0}).report); });
test('argent = recette + pourboires − frais', () => { const s=base({weather:Array(62).fill(hot)}), r=simulateDay(s,{deliveryMinute:0});
  assert.ok(Math.abs(r.money-(s.money+r.report.revenue+r.report.tips-r.report.fees))<1e-6); });
test('chronologie triée et bornée', () => { const r=simulateDay(base({weather:Array(62).fill(hot)}),{deliveryMinute:0}); r.timeline.reduce((p,e)=>{ assert.ok(e.t>=p && e.t<=720); return e.t; },0); });
test('livraison tardive : pas de vente avant si le stock est vide', () => { const s=base({weather:Array(62).fill(hot), stock:{lemons:[],sugarKg:0,iceKg:0,cups:0,luxe:0}, order:{lemonsKg:2,sugarKg:1,iceKg:0,cups100:1}});
  assert.ok(simulateDay(s,{deliveryMinute:120}).timeline.filter(e=>e.type==='buy').every(e=>e.t>=120)); });
test('jour 1 sans ardoise : les clients demandent le prix', () => { const r=simulateDay({...base({weather:Array(62).fill(hot)}), day:1, slate:false},{deliveryMinute:0}); assert.ok(r.timeline.some(e=>e.type==='ask')); });
test('verres prêts bornés par le stand', () => { const r=simulateDay(base({weather:Array(62).fill(hot), prepareTarget:999}),{deliveryMinute:0}); assert.ok(r.report.wasted.glasses>=0); });
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat(sim): simulation d'une journée`.

### Task 9: État de partie, soirée, enchaînement, faillite, fin

**Files:** Create `src/sim/game.js`, `test/game.test.js`

**Interfaces:** Consumes Tasks 2–8. Produces :
- `initialState(seed): GameState` (jour 1, 50 €, réputation 50, prix 1,50 €, `prepareTarget` 10, `slate:false`, `START_STOCK`, équipement de départ, météo `generateSummer(seed)`, `version:2`).
- `placeOrder(state, order): {state, ok, reason?:'argent'}` ; `buy(state, item): {state, ok, reason?}` (débite, ajoute à `pending`, livré au matin suivant ; `equipmentValue += coût`) ; `buyAd(state, type): {state, ok, reason?}` (pour le lendemain, `eff = 0,7^rang`) ; `stepPrice(state, delta:+1|-1): GameState` (pas de 0,10 €, bornes 0,50–6,00 €, calcul en centimes entiers).
- `deliveryMinuteFor(state): number` (0, ou 60 à 180 avec une probabilité de 5 %) ; `startDay(state): GameState` (livre `pending`). Le jour 1, `simulateDay` considère l'ardoise posée à partir de la minute 300 (14 h) ; `endDay` du jour 1 met `slate` à vrai.
- `endDay(state, result): GameState` (applique le résultat, `spoilLemons`, `breakLuxe`, glace perdue, ajoute le rapport, dons aux jours tirés par la graine — 4 à 6 dons de 10 à 30 €, `gifts += montant`, message —, jour suivant ou `over:'finished'` après le jour 62).
- `checkBankruptcy(state): {bankrupt, reasons:string[]}` (le soir : aucun verre complet possible avec stock + commande payée, et argent insuffisant pour 1 kg de citrons, 1 kg de sucre et 100 gobelets aux prix du lendemain ; raisons tirées de l'historique : stock perdu, prix trop bas, prix trop élevé, publicité non rentable, investissement trop tôt).
- `finalScore(state): {revenue, profit, profitability, title}` (formules et seuils des Global Constraints).
- `newSummer(previous): GameState` (nouvelle graine = graine précédente + 1).

- [ ] **Step 1: Write the failing test**

```js
test('état initial', () => { const s=initialState(1); assert.equal(s.money,50); assert.equal(s.stock.iceKg,3); assert.equal(s.slate,false); assert.equal(glassesPossible(s.stock,'main'),50); });
test('argent jamais négatif en cumulant commande, achat et publicité', () => { let s=initialState(1);
  s=placeOrder(s,{lemonsKg:5,sugarKg:1,iceKg:5,cups100:1}).state; const b=buy(s,'stand1'); const a=buyAd(b.state,'sandwich');
  assert.equal(a.ok,false); assert.ok(a.state.money>=0); });
test('achat livré le lendemain', () => { let s={...initialState(1), money:100}; s=buy(s,'stand1').state; assert.equal(s.equipment.stand,0); s=startDay({...s, day:2}); assert.equal(s.equipment.stand,1); });
test('prix aux bornes, multiples de 0,10', () => { let s=initialState(1); for(let i=0;i<80;i++) s=stepPrice(s,+1); assert.equal(s.price,6);
  for(let i=0;i<80;i++) s=stepPrice(s,-1); assert.equal(s.price,0.5); s=stepPrice(s,+1); assert.equal(s.price,0.6); });
test('fin après le jour 62', () => { let s={...initialState(1), day:62}; s=endDay(s, simulateDay(s,{deliveryMinute:0})); assert.equal(s.over,'finished'); });
test('faillite expliquée', () => { const b=checkBankruptcy({...initialState(1), money:0, stock:{lemons:[],sugarKg:0,iceKg:0,cups:0,luxe:0}}); assert.equal(b.bankrupt,true); assert.ok(b.reasons.length>=1); });
test('score et titres', () => { const s={...initialState(1), money:3000, equipmentValue:2000, gifts:100, history:[{revenue:4000}]};
  const f=finalScore(s); assert.equal(f.profit, 3000+1000-50-100); assert.equal(f.title, 'Entrepreneur de l\'été'); });
test('nouvel été', () => assert.notDeepEqual(newSummer(initialState(1)).weather, initialState(1).weather));
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat(sim): soirée, enchaînement des journées, faillite et fin`.

### Task 10: Conseil du soir et aide des premiers jours

**Files:** Create `src/sim/advisor.js`, `test/advisor.test.js`

**Interfaces:** Consumes Tasks 3, 7, 9. Produces `adviseOrder(state): {order:Order, text:string[]}` (prévision tirée du **bulletin** du lendemain — jamais de la météo réelle —, ventes attendues ×1,1, moins le stock utilisable ; 2 à 3 lignes de 40 caractères au plus) ; `helpLevel(day): 'explications'|'conseils'|'alertes'|null` (jours 1–2, 3–4, 5, puis `null`) ; `eveningChecklist(state, flags:{heardBulletin, checkedStock, ordered, choseAd}): {label:string, done:boolean}[]` (4 tâches dans l'ordre du CDC) ; `orderReminderDue(minute, ordered): boolean` (vrai à partir de 17 h 45, soit la minute 525, si la commande n'est pas passée).

- [ ] **Step 1: Write the failing test**

```js
test('conseil fondé sur le bulletin, pas sur la météo réelle', () => { const s=initialState(2); const t=JSON.parse(JSON.stringify(s));
  t.weather[1].slots=[{temp:35,rain:false},{temp:35,rain:false},{temp:35,rain:false}]; assert.deepEqual(adviseOrder(s).order, adviseOrder(t).order); });
test('veille de pluie : pas de glace', () => { const s=initialState(2); s.weather[1].bulletin={pressure:'baisse', wind:4, clouds:'stratus', sea:'agitée'}; assert.equal(adviseOrder(s).order.iceKg, 0); });
test('messages courts', () => { const a=adviseOrder(initialState(2)); assert.ok(a.text.length<=3 && a.text.every(l=>l.length<=40)); });
test('aide dégressive', () => { assert.equal(helpLevel(1),'explications'); assert.equal(helpLevel(4),'conseils'); assert.equal(helpLevel(5),'alertes'); assert.equal(helpLevel(6),null); });
test('rappel à 17 h 45', () => { assert.equal(orderReminderDue(524,false),false); assert.equal(orderReminderDue(525,false),true); assert.equal(orderReminderDue(600,true),false); });
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat(sim): conseil de l'oncle Franz et aide des premiers jours`.

### Task 11: Sauvegarde, records, export, import

**Files:** Create `src/save.js`, `test/save.test.js`

**Interfaces:** Produces `SAVE_KEY = 'citronnade.v2'` ; `saveGame(storage, state): boolean` (et instantané `citronnade.v2.day.<n>` ; `false` sans exception si le stockage échoue) ; `loadGame(storage)` ; `loadDay(storage, day)` ; `saveRecord(storage, score): boolean` (garde le meilleur bénéfice) ; `loadRecord(storage)` ; `exportGame(state): string` ; `importGame(text): GameState` (lève `Error('Fichier de partie invalide')`).

- [ ] **Step 1: Write the failing test**

```js
const mem=()=>{ const m=new Map(); return {getItem:k=>m.has(k)?m.get(k):null, setItem:(k,v)=>m.set(k,String(v)), removeItem:k=>m.delete(k)}; };
test('aller-retour', () => { const st=mem(), s=initialState(4); assert.equal(saveGame(st,s),true); assert.deepEqual(loadGame(st),s); });
test('instantané par jour', () => { const st=mem(); saveGame(st,{...initialState(4), day:3}); assert.equal(loadDay(st,3).day,3); });
test('stockage indisponible', () => { const broken={getItem(){throw 0}, setItem(){throw 0}}; assert.equal(saveGame(broken,initialState(1)),false); assert.equal(loadGame(broken),null); });
test('meilleur record gardé', () => { const st=mem(); saveRecord(st,{profit:2000}); saveRecord(st,{profit:1500}); assert.equal(loadRecord(st).profit,2000); });
test('export/import', () => { const s=initialState(8); assert.deepEqual(importGame(exportGame(s)),s); assert.throws(()=>importGame('{"version":9}'),/invalide/); });
```

- [ ] **Step 2–4:** run, implement, run. **Step 5: Commit** `feat: sauvegarde, records, export et import`.

### Task 12: Outil d'équilibrage et calage

**Files:** Create `tools/simulate-summer.js` ; Modify `src/sim/demand.js` (`BASE_POTENTIAL_PER_HOUR`)

**Interfaces:** Consumes Tasks 2–10 (le même code que le jeu, sans interface). Produces la commande `node tools/simulate-summer.js [n]` qui joue `n` étés (défaut 200) par profil et imprime, par profil : faillites (%), bénéfice médian, 10e centile, part des étés avec triporteur et jour médian de son achat.

Profils (repris de la simulation du CDC) : **expert** (commande = `adviseOrder` avec un bulletin lu correctement, prix optimal par tranche, achats dans l'ordre téléphone, stand 1, verres de luxe, manivelle, stand 2, TPE, caisse, stand 3, colonne, stand 4, stand 5, électrique, en gardant 80 € de réserve, publicité si son gain attendu dépasse son coût) ; **appliqué** (bulletin juste 7 fois sur 10, prix 1,50 € + 0,20 € par niveau de stand + 0,50 € si chaleur annoncée, réserve 40 €, tracts le samedi) ; **négligent** (60 verres commandés chaque jour, 3 kg de glace, 1,50 €, stands 1 et 2 seulement) ; **dépensier** (achète tout dès que possible, avion ou homme-sandwich chaque jour).

- [ ] **Step 1:** implémenter l'outil.
- [ ] **Step 2: Calibrer** `BASE_POTENTIAL_PER_HOUR` jusqu'à obtenir, sur 200 étés : expert — triporteur dans au moins 90 % des étés, jour médian entre 43 et 47 ; aucune faillite pour expert, appliqué et négligent ; dépensier — faillite dans 5 à 20 % des étés. Relancer `npm test` après le calage.
- [ ] **Step 3:** si les bénéfices médians s'écartent de plus de 25 % des seuils du magazine (appliqué vers 3 700 €, expert vers 5 300 €), le signaler dans le compte rendu de la tâche, sans changer les seuils.
- [ ] **Step 4: Commit** `feat(tools): simulation d'été et calage de la demande`.

### Task 13: Rendu de la digue, des stands, de la lumière

**Files:** Create `src/render/scene.js`

**Interfaces:** Consumes les globaux de `src/engine/` (`T`, `M`, `STAND_M`, `V`, `BEACH_S`, `SIGN`, `person`, `camille`, `rndPerson`, `personSprite`, `hud3`, `bubbleHD`, `RW`, `RH`, `PX`) ; `TimelineEvent`. Produces `createScene(canvas): {setDay(weather:DayWeather, standLevel:number, day:number):void, setTimeline(events):void, draw(minute:number):void, sprites:{add(s), remove(s)}}`.

Décisions :
- Caméra de jeu `{pos:[-7,4.6,-3], target:[12,0.8,16], fov:62}` (maquette `matin.html`). Le décor est rendu dans un canevas hors écran à chaque changement de lumière (au plus une fois par heure de jeu) ; `draw` le recopie puis trie et dessine les sprites.
- Lumière : matin doré à 9 h (maquette `matin.html`), midi, ciel de la tranche (nuageux, pluie avec gouttes) ; à partir du coucher du soleil (vers 22 h début juillet, 20 h 45 fin août, interpolé), le ciel passe à l'orange puis au bleu nuit, les fenêtres des villas s'allument (faces de couleur `V.win` rendues émissives, comme dans `nouveautes.html`) et les réverbères brillent.
- Six stands en 3D, simples mais distincts : 0 table pliante avec sacs au sol ; 1 rallonges ; 2 roulettes et auvent ; 3 table de luxe, pancarte « CAMILLE » ; 4 grand auvent, cloche, drapeau, nappe ; 5 triporteur. Formes reprises de `cdc/maquettes/objets.html`.
- Clients : de ±40 m le long de la promenade jusqu'à la file (`x = −1,8 − 1,2 × rang`, `z = 1,8`), attente, achat (repart avec un gobelet) ou départ ; 1,2 m/s ; Camille derrière la table `[-1.3,0,4.3]`. Bulles avec `bubbleHD`. Sur un appareil lent (moins de 25 images par seconde mesurées sur 3 s), les promeneurs d'ambiance sont divisés par deux.

- [ ] **Step 1:** implémenter ; brancher dans `main.js` une chronologie factice de 20 clients et un changement d'heure accéléré.
- [ ] **Step 2: Vérifier** par capture Edge headless (`msedge --headless --screenshot --virtual-time-budget=8000 --allow-file-access-from-files --user-data-dir=<nouveau dossier>`) à 9 h, 13 h et 21 h 30, et pour chacun des six stands : décor, file et nuit visibles, aucune erreur en console, au moins 30 images par seconde sur 5 s.
- [ ] **Step 3: Commit** `feat(render): digue 3D, stands et lumière du jour`.

### Task 14: Les 32 animations, l'ardoise et le jour 1

**Files:** Create `src/render/anims.js`

**Interfaces:** Consumes `createScene().sprites`, `TimelineEvent`, `GameState`. Produces `createAnims(scene, rng): {plan(day:number, state, report, timeline):void, update(minute:number):void, zoom(kind:'slate', text:string):Promise<void>}`.

Décisions :
- Les 32 animations du § 21 : 1, 2, 3, 4, 5, 8, 9, 15, 20, 21, 36, 39, 42, 48, 61, 62, 65, 66, 72, 73, 76, 78, 80, 81, 100, 103, 104, 106, 109, 110, 112, 256 ; déclencheurs et répliques tels que dans `cdc/animations-passants.md` et `cdc/repliques.md`. Les animations de clients (1 à 9, 15, 20) s'attachent aux événements de la chronologie ; les autres sont planifiées par `plan` selon leur condition (heure, météo, stock, jour) ; une même animation d'ambiance ne revient pas avant 3 jours.
- Plan rapproché (n° 110 et 256) : la caméra zoome sur Camille 2 à 3 secondes, le temps de jeu est suspendu, un toucher le passe ; dessin d'après `nouveautes.html` (scène 1).
- Jour 1 : arrivée de Camille en skate ; M. Ranvel passe avec son camion (« Ah, c'est toi Camille qui as lancé ton commerce ! », « Commande avant 18 h, je livre à 9 h ! ») et offre 3 kg de glace ; vers 10 h, le policier municipal rappelle l'affichage des prix ; vers 14 h, le maire offre l'ardoise, Camille écrit son premier prix (zoom). Le camion de M. Ranvel livre chaque matin (n° 72) avec un dialogue différent par jour (`cdc/repliques.md` § 10).
- Les animations 42 et 66 (goélands à terre, vieux pêcheur) n'apparaissent que la veille d'un mauvais temps réel, comme indices.

- [ ] **Step 1:** implémenter.
- [ ] **Step 2: Vérifier** avec une graine de test qui force chaque condition (pluie, plus de 32 °C, rupture, prix trop élevé, jour 1) : chaque animation apparaît au moins une fois en 10 jours simulés, les bulles tiennent en 2 lignes, aucune erreur en console.
- [ ] **Step 3: Commit** `feat(render): animations de la V1, ardoise et jour 1`.

### Task 15: Interface

**Files:** Create `src/ui/hud.js`, `src/ui/phone.js`, `src/ui/panels.js` ; Modify `style.css`, `index.html`

**Interfaces:** Consumes Tasks 2–11, 14. Produces :
- `createHud(root): {update(state, report, minute):void, onPriceStep(cb:(delta)=>void):void}` — bandeau d'état (jour, date, température, argent) ; barre de suivi repliée (pièce + recette, verre + vendus du jour et de l'heure écoulée, citron, sucre, gobelet, glaçon ; symbole en rouge si stock bas) qui se déplie en tableau de bord (recette, verres, clients perdus par cause, paiements, pourboires, coûts du jour, point mort avec barre verte une fois franchie, stocks) ; ardoise : un toucher ouvre + et −.
- `createPhone(root): {message(from, lines):void, checklist(items):void, advice(advice, onApply:(order)=>void):void, vibrate():void}`.
- `showTitle(root, record):Promise<void>` (crédits « D'après Citronnade, Hebdogiciel 1985 (Exelvision EXL100) ») ; `showEvening(root, state, ctx):Promise<{order, purchases:string[], ads:string[], prepareTarget}>` (bulletin en 4 lignes avec pictogrammes, prix du lendemain, quantités avec + et −, total et argent restant, catalogue des achats et des publicités, bouton « Reprendre ces quantités » du conseil ; validation impossible si le total dépasse l'argent) ; `showReport(root, report)` ; `showDateFlip(root, fromDay, toDay)` (page qui bascule vers le haut, maquette `nouveautes.html` scène 7) ; `showBankruptcy(root, reasons):Promise<'restart'|'reload'>` ; `showEnd(root, score, record):Promise<'replay'>` (couverture du magazine avec le titre du palier) ; invitation à tourner l'appareil en portrait.
- Aide des cinq premiers jours selon `helpLevel` ; liste du soir à 16 h 30 ; vibration et voyant à 17 h 45 si la commande manque ; bandeau « La partie ne pourra pas être sauvegardée sur cet appareil » si `saveGame` échoue.

- [ ] **Step 1:** implémenter.
- [ ] **Step 2: Vérifier** dans le navigateur : barre repliée et dépliée, ardoise aux bornes (Review Focus 5), commande plus chère que l'argent (Review Focus 1), conseil appliqué par le bouton, bilan, bascule de date, faillite forcée, couverture du magazine ; captures headless à 960 × 540 et 1280 × 800.
- [ ] **Step 3: Commit** `feat(ui): barre de suivi, téléphone, soirée, bilan et magazine`.

### Task 16: Boucle de jeu, son et parcours rapide

**Files:** Create `src/audio.js` ; Modify `src/main.js`

**Interfaces:** Consumes Tasks 2–15. Produces `createAudio(): {unlock():void, jingle():void, ambience(on:boolean):void, till():void, setMuted(m:boolean):void}` (Web Audio : jingle de 2 s, vagues et mouettes en fond, caisse à chaque vente ; activé au premier toucher, bouton pour couper) ; phases dans `main.js`.

Décisions :
- Phases : titre → matin (livraison, achats livrés, jingle) → journée (5 minutes ; `minute += dt / 300000 × 720`, `dt` plafonné à 100 ms ; pause, avance rapide ×4) → 16 h 30 liste du soir → 17 h pause et soirée (bulletin, conseil, commande, achats, publicité) → vente jusqu'à 21 h → tombée de la nuit, Camille plie le stand (n° 100) → bilan → faillite éventuelle → sauvegarde → bascule de date → jour suivant ; après le jour 62, magazine, record, « Rejouer l'été » (`newSummer`).
- **Parcours rapide** : bouton réservé, ouvert par `?parcours=1` dans l'adresse ; 62 jours à 10 secondes chacun, commande = `adviseOrder`, achats et publicité du profil expert de `tools/simulate-summer.js` ; on voit le début des animations de chaque jour et la bascule de date, puis le bilan de l'été et la couverture du magazine. La partie sauvegardée du joueur n'est pas modifiée.

- [ ] **Step 1:** implémenter.
- [ ] **Step 2: Vérifier** : jouer les jours 1 à 3 (scénario du jour 1 complet), recharger et retrouver le jour 3 ; onglet en arrière-plan 1 minute puis retour (Review Focus 3) ; `localStorage` bloqué (Review Focus 2) ; graine de test avec rupture en pleine tranche puis livraison tardive (Review Focus 4) ; parcours rapide complet en 10 à 11 minutes, sans erreur, avec la couverture du magazine à la fin ; son coupé puis rétabli.
- [ ] **Step 3:** `npm test` — tous PASS.
- [ ] **Step 4: Commit** `feat: boucle de jeu, son et parcours rapide`.

---

## Laissé au constructeur

- Mise en page exacte des panneaux, du téléphone et de la barre de suivi, dans l'esprit de `cdc/maquettes/nouveautes.html`, lisible au doigt.
- Forme exacte des tirages dans les bornes fixées ; découpage interne de `day.js` et de `anims.js`.
- Choix du dialogue quotidien de M. Ranvel parmi ceux de `cdc/repliques.md`, sans répétition dans l'été.
