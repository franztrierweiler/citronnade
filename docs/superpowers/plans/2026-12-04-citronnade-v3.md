# Citronnade V3 — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** livrer la V3 du § 21 du CDC : drone de livraison, aéronavale (Charles de Gaulle, Rafale, NH90), Patrouille de France, grands événements animés et catalogue complet des animations (`cdc/animations-passants.md`, n° 1 à 274).

**Architecture :**
- Une tâche d'infrastructure (V0) crée un registre d'animations. Chaque module de la vague A y déclare ses planificateurs et ses dessins, sans modifier `anims.js` ni `scene.js` au-delà d'un import.
- La vague A écrit en parallèle les modules par thème.
- La vague B cale le drone de livraison dans l'économie, mesure les performances, relit l'ensemble et publie la V3.0.

**Tech Stack :** JavaScript ES modules sans bibliothèque ni build, canvas 2D, moteur `poly3d.js` (décor) et sprites, Web Audio, `node --test`.

**Spec :** `cdc/cahier-des-charges.md` (§ 4, 5, 9, 14, 16, 21), annexes `cdc/animations-passants.md` et `cdc/repliques.md`, maquettes `cdc/maquettes/digue3d.html` (drone, cockpit), `quatorze-juillet.html`, `alphajet.html`, `galerie3d.html`, `objets.html`.

**Branche :** `v3`, partie de `v2.1` (V2.0 publiée, plus une correction des bulles), avec les spécifications de `cdc` fusionnées. Chaque agent part d'un worktree : `git reset --hard <tête de v3 donnée dans la consigne>`, ports de serveur et de débogage propres, un seul Edge headless à la fois, jamais `taskkill`.

## Global Constraints

- Aucune dépendance, aucun build. `src/engine/` n'est jamais modifié.
- **Textes** : bulles de 2 lignes de 42 caractères au plus, messages de l'oncle Franz de 3 lignes au plus.
- **Marques et insignes** : aucune vraie marque. Exception décidée par le CDC (§ 2) : les insignes de l'État sont affichés (Marine nationale, cocardes, pavillons, numéro de coque R91 du Charles de Gaulle).
- **Ventes identiques** : toute nouvelle animation a son propre générateur, de sorte que les ventes et le plan des animations existantes restent identiques à graine égale. Seuls font exception les effets voulus sur la demande (drone de livraison, événements déjà chiffrés dans `events.js`).
- **Performance** :
  - vue de jeu : environ 5 ms par image ;
  - vue drone : 20 ms par image en moyenne au plus (Edge headless sans GPU, `stats.flyMs`) ;
  - rien n'est dessiné hors champ ;
  - les maillages lourds ont des niveaux de détail (`lodHidden`, `fly-list.js`).
- **Parcours rapide** : il montre les événements sans erreur et ne touche pas à la sauvegarde.
- **Catalogue** : chaque animation faite est marquée dans `cdc/animations-passants.md` (colonne ou mention « V3, fait »).
- **Qualité** : `node --check` passe sur tous les modules (`test/modules.test.js`). Aucune exception de console dans le vrai jeu.

## Review Focus

1. Drone de livraison acheté sans paiement par téléphone, ou vent fort : il ne décolle pas, avec un voyant rouge, et le joueur comprend pourquoi.
2. Grand événement le jour d'un mini-jeu, d'un tour en skate ou d'une livraison express : rien ne se superpose de façon absurde (priorité claire, ou report).
3. Plusieurs animations lourdes dans le champ en même temps (14 juillet, Patrouille de France, foule) : le temps par image reste dans la cible.
4. Partie V2.0 sauvegardée chargée en V3 : reprise au même jour, drone non acheté, sans erreur.
5. Nuit du 14 juillet (vente jusqu'à 23 h) : feu d'artifice, retraite aux flambeaux, la soirée s'ouvre ensuite normalement.

---

## Vague 0 — registre d'animations (1 agent, d'abord)

### Task V0 : registre des modules d'animation

**Files :** Create `src/render/registry.js`, `test/registry.test.js` ; Modify `src/render/anims.js`, `src/render/scene.js` (quelques lignes).

**Interfaces :** `registerAnimations({id, plan(day, state, ctx) -> item[], draw(item, m, api), sounds?})` ; `planRegistered(day, state, ctx) -> item[]` ; `drawRegistered(item, m, api)`.
- `api` donne ce dont un module a besoin pour dessiner : `sprite`, `mesh`, `bubble`, `project`, `camHead`, positions utiles (`STAND`, `QUEUE`, rampe, cale) et `rng` dérivé.
- Chaque item a `{n, t, dur, module, …}`.
- Le registre appelle aussi les modules existants s'ils le souhaitent (migration facultative).

- [ ] **Step 1 : tests** — enregistrement, plan agrégé trié, générateur propre à chaque module (le plan existant est identique sans module), dessin appelé seulement dans la fenêtre de l'item.
- [ ] **Step 2 :** lancer les tests ; échec attendu.
- [ ] **Step 3 :** écrire le code, avec un module d'exemple minimal sous test.
- [ ] **Step 4 :** lancer `npm test`, puis vérifier dans le jeu (aucune exception).
- [ ] **Step 5 :** commit « Registre des modules d'animation ».

## Vague A — modules en parallèle (10 agents, chacun dans son module, enregistré par V0)

### Task A1 : drone de livraison (CDC § 14, catalogue n° 98, 192 et séquence détaillée)

**Files :** Create `src/sim/drone.js`, `src/render/delivery-drone.js`, tests.

Règles (CDC § 14) :
- Prix 1 200 €, et le drone exige le paiement par téléphone.
- Base sur la table ; électricité 10 € par jour.
- Supplément de 1 € par verre livré.
- Sans batterie d'appoint (stands 0 à 2), arrêt après 10 livraisons.
- Clientèle de plage en plus de celle du stand.
- Au sol par vent fort.
- Débit selon la durée d'un aller-retour.

Ce qu'il faut faire :
- **Simulation** : commandes et livraisons dans `simulateDay`, via `opts` ou état ; rapport `report.drone` (livraisons, recette, coûts).
- **Achat** : au catalogue du soir, avec le conseil de Franz (déconseillé avant la table de luxe).
- **Tableau de bord** : état du drone (au sol, en vol, en retour) et voyant batterie.
- **Défi « Drone remboursé »** : visible (`challenges.js`).
- **Séquence animée en 8 étapes**, comme dans l'annexe : commande avec épingle, préparation, décollage, vol, approche, livraison, retour, et gags (goéland n° 192, enfant qui court, refus par vent fort).
- **Son** : hélices (`audio.drone`), bip de validation.

Tests : règles chiffrées, vent fort, limite de 10, défi, ventes du stand inchangées sans drone.

### Task A2 : aéronavale (Charles de Gaulle, Rafale, NH90)

**Files :** Create `src/render/navy.js`, tests.

Calendrier existant (`events.js`) :
- J37 et J38 : porte-avions visible au loin (n° 221), passage du Rafale le premier jour, appontages pendant deux jours (n° 247), annonce du marchand de journaux (n° 222) ;
- J27 : exercice des commandos en NH90 (n° 220).

Ce qu'il faut faire :
- Maillages légers, à niveaux de détail, d'après `cdc/maquettes/digue3d.html` (cockpit) et `objets.html` s'ils y figurent. Insignes de l'État permis.
- Mouvements : passage bas du Rafale avec son, appontage au loin, hélicoptère en stationnaire et commandos qui descendent en corde sur la plage, foule qui regarde.
- Visibles en vue de jeu (au loin) et en vue drone. Un vol automatique peut cadrer l'événement.

### Task A3 : 14 juillet (Patrouille de France, fanfare, flambeaux, feu d'artifice)

**Files :** Create `src/render/bastille.js`, tests.

- D'après `cdc/maquettes/quatorze-juillet.html` et `alphajet.html`.
- Digue pavoisée, fanfare l'après-midi.
- Passage de la Patrouille de France : 8 Alpha Jet, fumées bleu-blanc-rouge, figures.
- Retraite aux flambeaux au crépuscule, feu d'artifice la nuit au-dessus de la mer jusqu'à 23 h (la vente se prolonge déjà, CDC § 4). Bruitages.
- Coût par image surveillé : particules plafonnées.

### Task A4 : grands événements de plage et de sport

**Files :** Create `src/render/events-beach.js`, tests.

Événements animés le jour prévu par `events.js` (CDC § 9), d'après le catalogue :
- châteaux de sable du 4 juillet, avec le drapeau américain (n° 255) ;
- joggeurs (213), beach-volley (224), course à pied (170, 234) ;
- régates (236), cerfs-volants (237), concours de pêche (238), course cycliste (245) ;
- colonie de vacances (231), grands départs (223).

Chaque animation garde son lien avec l'affiche et l'annonce de la veille, déjà faites.

### Task A5 : grands événements de la ville et des fêtes

**Files :** Create `src/render/events-town.js`, tests.

- rallye de voitures anciennes (239), tournage d'un film (240) ;
- trampolines du club Dickey (214) et la mascotte Dickey qui salue Camille (267) ;
- braderie (171), concert près du casino (232), camionnette du cirque Ringer (211) ;
- procession et fleurs sur la mer du 15 août (181), nettoyage citoyen (242) ;
- visite de l'oncle Franz (71), client célèbre incognito (92, 141), visite du maire (241) ;
- reportage photo (246), journaliste du magazine du 31 août (200, 201), s'ils ne sont pas déjà animés ;
- rappeur bruyant (210), marchand de glaces concurrent (68).

### Task A6 : incidents, marée et estran

**Files :** Create `src/render/tides.js`, `src/render/incidents.js`, tests.

- **Marée** (CDC § 5) : deux marées basses par jour, décalées d'environ 50 minutes d'un jour à l'autre. L'estran se découvre, avec petites rivières et flaques. Pêcheurs à pied, détecteur de métaux, crabes, char à voile.
- **Grandes marées** : grande marée (235), marée exceptionnelle (244, la mer au pied de la digue).
- **Incidents** : voilier échoué (219), hélicoptère de secours (204), feu de poubelle et pompiers (205), parachutiste (248), chevaux au galop (249), sauvetage d'un nageur (250).
- La couche de la mer (`sea-layer.js`) suit le niveau de la marée.

### Tasks A7 à A10 : catalogue complet, par sections de `cdc/animations-passants.md`

Chaque agent reprend les numéros de ses sections qui ne sont pas encore faits. Il vérifie dans le code et dans le catalogue ce qui existe déjà, et réutilise le générateur de personnages, les sprites et les répliques (`phrases.js`).

- **A7** : sections A (clients et achats), J (clients et commerce), I (Camille au travail, gestes manquants).
- **A8** : sections B (familles et enfants), C (animaux), D (sport et loisirs).
- **A9** : sections F (météo et heure du jour), G (événements rares et gags), M (événements, météo, gags), N (indices de la veille, vérifier ceux de la V1).
- **A10** : sections K (plage et mer), L (Villers-sur-Mer et ses repères : méridien de Greenwich, Paléospace…), H (vues spéciales).

Pour chacun :
- **Fréquence et conditions** : celles du catalogue (colonne « Quand »), avec la règle « une même animation d'ambiance ne revient pas avant 3 jours » ;
- **Effets sur la demande** : seulement s'ils sont écrits au catalogue et compatibles avec l'équilibre (sinon ambiance pure, signalé) ;
- **Tests** : planification et conditions, répliques courtes, ventes inchangées ;
- **Captures** de quelques animations.

---

## Vague B — intégration, équilibre, publication

### Task B1 : équilibre avec le drone de livraison

- Ajouter l'achat du drone au profil expert (`strategies.js`), après la table de luxe.
- Vérifier « le drone ne se rembourse pas sans batterie, environ 13 € nets par jour » (CDC § 14) et le défi « Drone remboursé ».
- Recaler si besoin, avec `node tools/simulate-summer.js`.

### Task B2 : performance et densité

Mesurer la vue de jeu et la vue drone les jours chargés : 14 juillet, aéronavale, braderie, foule de 17 h. Plafonner le nombre d'animations simultanées dans le champ (priorité aux événements). Réduire les effets sur un appareil lent (`stats.slow`).

### Task B3 : version, documents, relecture, publication

- `VERSION = 'V3.0'`, `CLAUDE.md`, CDC § 21 (V3 faite).
- Relecteur sur le modèle le plus capable : parcours rapide complet, 14 juillet de nuit, aéronavale, drone de livraison.
- Une vague de corrections, puis la publication, avec l'accord de l'utilisateur.
