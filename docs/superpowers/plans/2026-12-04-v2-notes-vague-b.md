# Notes du contrôleur pour la vague B (retours de la vague A)

- A8 : B1 doit passer ctx.hourAgo = liveView(day, state, minute - 60) et ctx.events = eventsOn(seed, day) (champ demand).
- A3 : aide-mémoire illustré du grand-père (CDC §8) absent du carnet : à ajouter en B2 (onglet ou encadré).
- A4 : B2 fournit report.bought (achats du soir) ; corriger la largeur des graphes mesurée trop tôt (BI pleine largeur), redessin au redimensionnement.
- A2 : bulle pour motif 'away' (scène) à ajouter en B3 ; visites 'who' sans animation propre (B3).
- A1 (B1 doit brancher) : lemonPriceFactor(seed, day) sur supplierPrices (citrons, livraison du jour) ; reputationDelta(seed, day) le soir (endDay) ; event 'coupure' cut:{from,to} → TPE sans effet dans simulateDay (clients carte) ; announcementsFor contient aussi Primeur et Club Dickey ; deliveryByFor pour la camionnette du grossiste (anims).
- A1 : contrainte jour de semaine (samedi/dimanche) non respectée pour cerfs-volants, course, cycliste — à corriger en C1.
- Conseil de Franz : 3 lignes = intro bulletin + titre + quantités sur 1 ligne (sinon « Voici ma commande, juste en dessous. ») → B1 : afficher les quantités conseillées à côté du bouton « Reprendre ces quantités » (panneau du soir et téléphone).
- A6 : onTurn appelé ~90 fois par partie (toutes demandes) → B3 répartit 180 min au prorata des familles posées ; pause du jeu → close() ou geler les bulles.
- A10 : main.js passe `miniGame: false` à autoFlightDue → B3 branche l'état réel du mini-jeu. Vue drone floue (demi-résolution), sans nuages ni soleil : à améliorer en C (qualité) si le temps le permet.
- A7 morpion : onTurn(turns) à chaque coup de Camille ; B3 répartit ~60 min. Sons : chalk() (A9) au coup, cards() pour les 7 familles, cheer() en fin de partie gagnée.
- A5 Scrooble : onTurn(0..4) après chaque coup des voisins ; 36 min par appel.
- Jour 1 (demande utilisateur) : M. Ranvel vient à pied, sans camion ni cagettes, se présente, raconte son métier et vient seulement se présenter et raconter son métier (5 à 7 bulles) ; ne donne rien : START_STOCK.iceKg passe à 0, n° 109 et ice:first retirés, tests et équilibre à revoir. Dans anims.js (planDay, R_J1) — à faire après la fusion de B1/B3 et des répliques.
- Après B2 (pour C) : barre de suivi qui déborde sur le bandeau d'état avec « 49 luxe » ; « Reprendre ces quantités » proposé quand Franz dit « Rien à commander » ; vue drone automatique pendant les bandeaux de 17 h (interdire pendant toasts/adviceIntro) ; messages du soir de Franz affichés seulement le lendemain 9 h ; franzChartComment toujours la même phrase (varier).
