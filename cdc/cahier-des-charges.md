# Citronnade — cahier des charges

Date : 2026-12-02 · Statut : validé

Légende : sans mention, la règle a été décidée par le commanditaire (l'oncle Franz). **[Proposition]** = proposée par le rédacteur et non contestée, à vérifier. **[Hypothèse]** = chiffre provisoire, à ajuster après simulation.

Annexes :
- [`animations-passants.md`](animations-passants.md) — 100 animations de passants et séquence du drone de livraison.
- [`repliques.md`](repliques.md) — répliques des personnages, messages du téléphone et annonces.
- Maquettes (ouvrir dans un navigateur) : [`maquettes/digue3d.html`](maquettes/digue3d.html) (digue en 3D, livraison, drone, cockpit), [`maquettes/galerie3d.html`](maquettes/galerie3d.html) (animations), [`maquettes/quatorze-juillet.html`](maquettes/quatorze-juillet.html), [`maquettes/objets.html`](maquettes/objets.html), [`maquettes/alphajet.html`](maquettes/alphajet.html).

---

## 1. Intention

Jeu de gestion 100 % JavaScript : Camille, 8 ans, tient un stand de citronnade sur la digue de Villers-sur-Mer pendant l'été.

Le jeu s'inspire de *Citronnade*, publié dans Hebdogiciel en 1985 (Exelvision EXL100), dont il reprend la boucle : acheter, deviner la demande d'après la météo, fixer le prix, produire, faire le bilan. Il la rend plus riche : météo à décoder, équipement à faire évoluer, publicité, moyens de paiement, drone de livraison, réputation, animations nombreuses.

Le héros est Camille, déjà héros de l'animation `../cam-anim`. Camille habite à Nantes et passe l'été à Villers-sur-Mer chez ses grands-parents. L'oncle Franz, à Paris, suit son commerce à distance et le conseille par messages.

**Joueur visé** : un enfant de 8 ans, Camille. Tout le jeu en découle : textes courts, mots simples, pictogrammes, guidage présent.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Un jeu agréable à regarder, très animé, au rendu pixel art 2D « un peu moins pixelisé » que cam-anim.
- Une gestion lisible : le joueur voit en permanence ses ventes, ses coûts et son point mort.
- Un défi de lecture : décoder un bulletin météo marine technique pour anticiper la demande.
- Jouable dans un navigateur sur ordinateur, tablette et téléphone, en paysage.

**Non-objectifs**
- Pas de musique (bruitages seulement, plus un jingle de début de journée).
- Pas de serveur ni de compte : tout se passe dans le navigateur.
- Pas de multijoueur, pas de classement en ligne.
- Un seul niveau de difficulté.

Jours gris (décidé) : les jours de pluie ou de froid, la vente est quasi nulle mais l'écran reste vivant, avec des animations en plus (n° 258 à 265) ; l'avance rapide reste possible.

Mini-jeu « Scrooble » (décidé) : un jour gris, Camille reçoit un message des voisins de la villa d'en face (« Viens jouer au Scrooble avec nous, nous sommes en face ! ») ; s'il accepte, une petite grille s'affiche avec des lettres à placer pour former des mots. Scrooble est un nom inventé, avec son propre logo ; ni le nom ni le dessin du vrai jeu ne sont repris. **[Proposition]**
- Grille de 9 × 9 avec quelques cases bonus, 7 lettres en main ; un mot de départ est déjà posé ; on place les lettres par glisser-déposer, le jeu vérifie le mot dans un dictionnaire de mots courants adapté à un enfant de 8 ans.
- Partie courte : 5 tours contre la famille voisine, qui joue des mots simples ; on peut arrêter à tout moment.
- Le temps de vente est suspendu pendant la partie ; pas d'argent en jeu. Récompense : les voisins deviennent des clients fidèles et viennent boire une citronnade au prochain beau jour.
- Au plus une invitation par jour gris, pas plus de trois dans l'été ; Camille peut refuser.

Mini-jeu de cartes « Les 7 familles de Villers » (décidé) : même principe, un autre jour gris. **[Proposition]**
- Invitation par message de la famille de la cabine de plage voisine (« On fait une partie de 7 familles dans la cabine, tu viens ? »).
- Jeu traditionnel des 7 familles, sans marque, dessiné aux couleurs de Villers : familles Citron, Pêcheur, Primeur, Paléontologue, Maître-nageur, Glacier, Plagiste ; dans chaque famille le grand-père, la grand-mère, le père, la mère, le fils, la fille.
- Camille et trois joueurs ; on touche une carte d'un adversaire pour demander (« Dans la famille Pêcheur, je voudrais la fille »). Bonne pioche : on rejoue. Partie courte, environ 5 minutes.
- Temps de vente suspendu, pas d'argent en jeu ; récompense : les voisins de cabine deviennent des clients fidèles.
- Avec le Scrooble, pas plus de trois invitations dans l'été en tout, jamais deux le même jour.

**Anti-objectifs (échec même si le jeu fonctionne)**
- Reproduire un jeu existant (nom, personnages, décors, musique reconnaissables).
- Afficher de vraies marques (Amazon, WhatsApp, Challenges, Citroën) : le jeu est public, les logos sont remplacés par des équivalents inventés et reconnaissables. Exception décidée : les insignes de l'État (logo de la Marine nationale, cocardes, pavillons, numéro de coque du Charles de Gaulle) sont affichés.
- Une demande qui devient infinie ou négative (défaut de la formule de 1985).

## 3. Contraintes

- Publication sur GitHub Pages, depuis un dépôt public.
- JavaScript sans bibliothèque ni outil de build (approche retenue, § 17).
- Navigateurs récents sur PC, tablette et téléphone ; jeu en paysage, commandes à la souris et au doigt.
- Sauvegarde dans `localStorage` (pas de cookie : non enregistré en `file://` par Chrome et limité à 4 Ko).
- Durée d'une journée de jeu : environ 5 minutes en accéléré.

## 4. Cadre temporel

- Période : du jeudi 1er juillet au mardi 31 août, soit 62 journées. Année calendaire : 2027 **[Hypothèse]** (l'été des 8 ans de Camille).
- Journée de vente : 9 h – 21 h **[Proposition]**. Avec 5 minutes par journée, une heure de jeu dure 25 secondes.
- Pause automatique pendant le bulletin météo et la commande du soir **[Proposition]**.
- Bouton d'avance rapide, utile les jours de pluie **[Proposition]**.

### Déroulement d'une journée

| Heure | Événement |
|---|---|
| 9 h | Le primeur livre la commande de la veille avec son camion à tôle ondulée, qui doit bien ressembler à un Citroën Type H (silhouette fidèle, sans logo de marque), portant l'inscription « Primeur Ranvel – Villers-sur-Mer ». Le matériel spécial arrive par une camionnette de livraison (logo inventé). Camille ouvre le stand. |
| 9 h – 21 h | Vente en temps accéléré, en 3 tranches météo de 4 heures. |
| en journée | Le joueur peut préparer la commande du lendemain. **[Proposition]** il peut aussi changer le prix, presser des verres d'avance, lancer une publicité du jour, consulter le carnet météo, fermer plus tôt. |
| 17 h | Bulletin météo marine pour le lendemain, sur la petite radio posée sur le stand **[Proposition : heure et lieu]** ; la vente continue. La maquette 4 (radio chez les grands-parents) est à reprendre dans ce sens. |
| fin d'après-midi | Rappel des tâches du soir (décidé), tout l'été. **[Proposition]** Vers 16 h 30, une petite liste à cocher s'affiche sur le téléphone de Camille : écouter la météo de 17 h, vérifier les stocks, passer la commande avant 18 h, choisir la publicité du lendemain. Chaque tâche se coche d'elle-même quand elle est faite ; à 17 h 45, si la commande n'est pas passée, le téléphone vibre et le voyant d'alerte clignote. |
| avant 18 h | Commande au primeur pour le lendemain (citrons, sucre, gobelets, glace). **[Proposition]** les achats d'équipement se font aussi le soir et arrivent le lendemain. |
| soir | Bilan de la journée, remarques des clients, Camille plie le stand et rentre en skate. La nuit tombe à l'écran (décidé) : le ciel passe à l'orange puis au bleu nuit, les réverbères de la digue et les fenêtres des villas s'allument, le casino s'illumine. **[Proposition]** Le coucher du soleil suit le vrai calendrier de Villers (vers 22 h début juillet, vers 20 h 45 fin août) : en août, Camille plie le stand à la tombée du jour. Puis la date bascule à l'écran (décidé) : **[Proposition]** une page de calendrier se tourne (« Jeudi 1er juillet » → « Vendredi 2 juillet ») avec un petit bruit de page, avant le lever du jour sur la digue à 9 h. Le 14 juillet, la vente se prolonge jusqu'à 23 h pour le feu d'artifice **[Proposition]** ; la météo de la tranche 17 h – 21 h continue jusqu'à 23 h (décidé). |

### Calendrier

- Week-end : +20 % de population.
- 14 juillet et 15 août : +45 % sur deux jours si le calendrier s'y prête. Selon le jour du férié :
  - mardi : lundi et mardi ;
  - jeudi : jeudi et vendredi ;
  - lundi ou vendredi : le férié et le week-end attenant ;
  - mercredi : le férié seul ;
  - samedi ou dimanche : seul le bonus week-end s'applique.
- En 2027 : 14 juillet un mercredi (bonus le 14 seul) ; 15 août un dimanche (bonus week-end seul).

## 5. Décor et rendu

- Décor en 3D à facettes, personnages en sprites 2D placés dans la scène et mis à l'échelle selon la distance (décidé). La caméra peut bouger : vue de jeu de trois quarts, vue drone en survol, vue au ras de la promenade.
- Décor d'après la digue réelle (photos) : large promenade pavée de briques rouges, muret blanc arrondi côté plage, digue surélevée d'environ 2,5 m au-dessus de la plage, cabines blanches alignées en contrebas (dos à la promenade, toits au niveau du muret), grands lampadaires blancs à deux bras, mâts à drapeaux, jardinières, bancs, villas normandes à colombages côté ville, plage, mer avec bateaux. Falaises des Vaches Noires au loin à l'ouest ; côte du Havre au nord-est.
- Le stand de Camille est sur la digue côté casino, à environ 1 km à l'est des Vaches Noires (décidé). La vue drone peut partir des falaises et longer la plage jusqu'au stand.
- À Villers, une rangée de mâts porte les drapeaux des 27 pays membres de l'Union européenne (décidé) ; on ne les montre qu'en vue drone, pas dans la vue de jeu. **[Proposition]** Mâts alignés le long de la digue côté casino, avec le drapeau européen et le drapeau français au centre, flottant selon le vent du jour.
- Rendu 3D en 960×540 ; personnages dessinés en formes arrondies (moins pixelisés).
- Le ciel, la lumière et la mer suivent la météo et l'heure (matin, grosse chaleur, pluie, coucher de soleil, nuit du 14 juillet).
- Le matin, la plage est très belle et la lumière magnifique (décidé ; rendu validé sur `maquettes/matin.html`). Soleil bas à l'est (à droite de la vue de jeu), lumière dorée et douce, longues ombres des passants et des cabines vers l'ouest, mer calme qui scintille, sable mouillé qui reflète le ciel, plage presque vide. À midi, lumière blanche et ombres courtes ; le soir, soleil couchant au nord-ouest, côté Vaches Noires.
- Camille : sprite de cam-anim (environ 18×34 px), tenue d'été.
- Les sprites des personnages gardent leur dessin pixel art (sprites de cam-anim réutilisés tels quels). **[Proposition]**
- Les personnages animés sont très variés (décidé). **[Proposition]** Un générateur combine : âge (bébé en poussette, enfant, adolescent, adulte, personne âgée, avec canne ou en fauteuil roulant), corpulence et taille, couleur de peau, coiffure et couleur de cheveux (dont chauves, barbes, tresses, chignons), tenues selon la météo et l'heure (maillot, robe d'été, short, chemise, coupe-vent et ciré par temps gris), accessoires (chapeau, casquette, lunettes de soleil, sac de plage, serviette, glacière, cerf-volant, ballon, poussette, vélo, trottinette, chien en laisse), groupes (couples, familles, bandes d'amis, colonies), démarches et vitesses différentes. Les personnages récurrents (grands-parents, M. Ranvel, boulanger, maître-nageur, policier…) gardent une apparence fixe.
- Repères locaux possibles : ligne du méridien de Greenwich sur la digue, clin d'œil au Paléospace.
- Marée : la plage change avec la marée. À marée basse, l'estran se découvre loin, avec de petites rivières et des flaques sur le sable mouillé (décidé). **[Proposition]** Deux marées basses par jour, décalées d'environ 50 minutes d'un jour à l'autre ; elles déclenchent les animations d'estran (pêcheurs aux filets, détecteur de métaux, crabes, char à voile).
- Référence visuelle : `maquettes/digue3d.html` (approche 3D retenue) et `maquettes/galerie3d.html` pour les animations.

### Données sur Villers-sur-Mer

| Donnée | Valeur | Source |
|---|---|---|
| Population permanente (hiver) | environ 2 440 habitants (population municipale ; 2 470 en population totale) ; en baisse d'environ 1,3 % par an | INSEE, base Banatic du ministère de l'Intérieur |
| Population en été | environ 25 000 personnes, soit près de dix fois plus | estimation de presse (revue Conflits), non officielle |
| Résidences secondaires | plus de 80 % des logements | revue Conflits |

**[Proposition]** La population de l'été module l'affluence sur la digue : environ 15 000 personnes début juillet, 25 000 du 14 juillet au 15 août, puis une baisse jusqu'à environ 12 000 fin août. Ce facteur s'ajoute à ceux de la météo, du week-end et des fériés.

## 6. Situation de départ

- Argent : 50 €, donnés par les grands-parents.
- Matériel : table pliante, chaise, presse-agrume manuel, 50 gobelets en carton.
- Stock : 2 kg de citrons (80 verres), 1 kg de sucre (100 verres). Les 50 gobelets limitent volontairement le premier jour à 50 verres : les clients disent « Plus de verres ? » et le joueur apprend à équilibrer sa commande (décidé).
- Affichage des prix : Camille n'a pas d'ardoise au départ. Le premier jour, le policier municipal lui rappelle qu'il faut afficher ses prix, puis le maire lui offre une ardoise (n° 256, décidé). L'ardoise affiche ensuite le prix du jour.
- Glace : aucune commande n'a pu être passée la veille ; le premier matin, M. Ranvel passe sur la digue et offre 3 kg de glace (30 verres) pour souhaiter bonne chance à Camille (décidé).
- Le 1er juillet, Camille arrive sur la digue en skateboard avec son matériel.

## 7. Production

- Un verre demande 10 g de sucre (règle de 1985).
- Un citron fait 5 verres (règle de 1985). Avec environ 8 citrons au kilo, 1 kg de citrons ≈ 40 verres **[Hypothèse]**.
- Un verre consomme un gobelet (jetable) ou un verre de luxe (réutilisable).
- Le presse-agrume limite le nombre de verres pressés par heure (décidé). Le presse manuel est lent : environ 10 verres par heure, à confirmer par simulation. Par forte chaleur, la file d'attente s'allonge et des clients repartent : acheter un meilleur presse devient une vraie décision (§ 12).
- Une citronnade doit être refroidie (§ 10).
- Pressage et service sont automatiques : le joueur ne fait pas de geste pour presser ; il règle le prix, le stock, la publicité et les commandes. **[Proposition]**
- Conservation des stocks **[Proposition]** : les citrons se gardent 3 jours, puis s'abîment ; le sucre, les gobelets et les verres de luxe se gardent ; un verre pressé non vendu est perdu au bout de 30 minutes de jeu, car il n'est plus frais (décidé) ; la glace ne se garde pas (§ 10). Les coûts du jour comptent les marchandises consommées ou perdues dans la journée.

## 8. Météo et bulletin

- La météo évolue par tranches de 4 heures.
- Été équilibré (décidé) : la météo des 62 jours est tirée au hasard selon la graine de la partie, mais bornée pour que la chance ne pèse pas plus que le talent. **[Proposition]** Le nombre de tranches à demande importante ou exceptionnelle reste dans une fourchette fixée par simulation ; jamais plus de 4 jours de pluie d'affilée ; au moins 2 beaux jours par semaine. La simulation a montré qu'un été entièrement au hasard pouvait diviser le bénéfice d'un bon joueur par deux (été pourri) ou le multiplier par 2,5 (canicule).
- Demande selon la tranche :

| Conditions | Demande |
|---|---|
| Pluie, ou moins de 18 °C | nulle |
| 18 à 26 °C | modérée |
| 26 à 32 °C | importante |
| Plus de 32 °C | exceptionnelle |

- Le bulletin doit être simple à décoder pour un enfant de 8 ans (décidé). **[Proposition]** Il se limite à quatre indices, chacun affiché aussi en pictogramme : pression (flèche qui monte ou descend), vent (drapeau plus ou moins tendu), nuages (dessin du type de nuage), mer (vagues calmes ou agitées). Le carnet contient un aide-mémoire illustré, donné par le grand-père, du type « pression qui monte + petits nuages ronds = beau et chaud ». Les règles sont fiables environ 9 fois sur 10, pour garder une petite part de surprise.
- Chaque soir, Camille écoute la météo marine sur une petite radio. La prévision du lendemain est exprimée en données à décoder (les quatre indices ci-dessus), avec le ton de la météo marine. Le bulletin ne dit jamais « il fera beau ».
- **[Proposition]** Un carnet de bord garde chaque bulletin à côté du temps réellement observé, pour apprendre les corrélations.
- Le constructeur définit la table de correspondance entre données du bulletin et météo réelle, cohérente avec la météorologie (anticyclone, cumulus de beau temps, cirrus annonçant une dégradation, etc.).

## 9. Demande et clients

### Nombre de clients potentiels

Population de base × facteur météo de la tranche × calendrier (week-end, fériés) × (1 + somme des bonus d'équipement) × publicité × réputation × hasard. Les bonus sont détaillés aux § 11 à 13.

Combinaison des bonus (décidé) : les bonus d'équipement (stand, TPE, paiement par téléphone) s'additionnent entre eux ; par exemple stand +40 %, TPE +30 % et téléphone +15 % donnent +85 %. Ce total est ensuite multiplié par la météo, le calendrier, la publicité et la réputation.

### Événements qui modifient l'affluence

- Grève ou panne du train Paris – Deauville, un jour dans l'été (décidé) : moins de Parisiens sur la côte, mais l'impact reste faible car la plupart des vacanciers viennent à Villers en voiture. **[Proposition]** −5 % de clients ce jour-là (−8 % un samedi, jour d'arrivée), annoncé la veille par la radio et par un message du conseiller.
- Incident sur le petit train Deauville – Villers (décidé) : il peut aussi être en panne ou supprimé un jour, avec peu d'impact. **[Proposition]** −2 % de clients ce jour-là ; les deux incidents peuvent se cumuler.

### Calendrier des événements

Règles (décidé) :
- Environ un grand événement tous les deux jours sur les 62 journées, en plus de l'ambiance quotidienne.
- Tout événement qui modifie la demande est annoncé la veille (radio, journal, affiche, message), avant la commande de 18 h ; seuls les incidents imprévisibles (voilier échoué, feu de poubelle, hélicoptère de secours) arrivent sans annonce.

Règles **[Proposition]** :
- Jamais deux grands événements le même jour, au moins un par semaine.
- Les événements à date fixe restent à leur date ; les autres sont mélangés à l'intérieur de leur semaine selon la graine de la partie, pour qu'une deuxième partie ne soit pas identique.
- Une même animation d'ambiance ne revient pas avant 3 jours.

Calendrier de référence **[Proposition]** (numéros du catalogue `animations-passants.md`) :

| Semaine | Jour | Événement |
|---|---|---|
| 1 | J1 jeu 1 juil. | Arrivée de Camille en skate ; le policier rappelle l'affichage des prix, le maire offre l'ardoise (256) (date fixe) |
| | J3 sam 3 | Grands départs du week-end (223) |
| | J4 dim 4 | 4 juillet : grand concours de châteaux de sable, drapeau américain hissé (255, date fixe) |
| 2 | J6 mar 6 | Groupe de joggeurs (213) |
| | J8 jeu 8 | Marchand de glaces concurrent (68) |
| | J10 sam 10 | Tournoi de beach-volley (224) |
| 3 | J12 lun 12 | Colonie de vacances (231) |
| | J14 mer 14 | Fête nationale : digue pavoisée, fanfare, Patrouille de France, retraite aux flambeaux, feu d'artifice (date fixe) |
| | J16 ven 16 | Voilier échoué (219, sans annonce) |
| | J18 dim 18 | Course à pied sur la digue (170, 234) |
| 4 | J20 mar 20 | Grève du train Paris – Deauville (207) |
| | J22 jeu 22 | Régates (236) |
| | J23 ven 23 | Reportage photo de la presse locale (246) ; l'article paraît le lendemain |
| | J24 sam 24 | Festival de cerfs-volants (237) |
| 5 | J26 lun 26 | Primeur absent, livraison de dépannage (209) |
| | J27 mar 27 | Exercice des commandos en NH90 (220) |
| | J29 jeu 29 | Rappeur bruyant (210) |
| | J31 sam 31 | Rallye de voitures anciennes (239) |
| 6 | J33 – J36 lun 2 – jeu 5 août | Trampolines du club Dickey (214) |
| | J35 mer 4 | Tournage d'un film (240) |
| | J37 – J38 ven 6 – sam 7 | Porte-avions visible au loin pendant deux jours ; passage du Rafale le premier jour (221) ; plusieurs Rafale appontent pendant les deux jours (247) ; annoncé la veille par le marchand de journaux (222) |
| | J39 dim 8 | Braderie (171) |
| 7 | J41 mar 10 | Hélicoptère de secours d'un véliplanchiste (204, sans annonce) |
| | J43 jeu 12 | Concert près du casino (232) |
| | J45 sam 14 | Visite de l'oncle Franz (71) |
| | J46 dim 15 | 15 août : procession et fleurs sur la mer (181, date fixe) |
| 8 | J47 – J50 lun 16 – jeu 19 | Camionnette du cirque Ringer (211) |
| | J48 mar 17 | Client célèbre incognito (92, 141) |
| | J50 jeu 19 | Concours de pêche (238) |
| | J52 sam 21 | Grande marée (235) puis marée exceptionnelle (244) |
| 9 | J54 lun 23 | Panne du train Deauville – Villers (208) |
| | J55 mar 24 | Nettoyage citoyen de la plage (242) |
| | J57 jeu 26 | Feu de poubelle, pompiers (205, sans annonce) |
| | J59 sam 28 | Visite du maire (241) |
| 10 | J60 dim 29 | Course cycliste (245) |
| | J62 mar 31 | Dernier jour : le journaliste du magazine (200, 201, date fixe) |

Événements qui restent tirés au hasard dans l'été, en dehors de ce calendrier : retard du primeur (195, 229), coupure d'électricité (243), hausse annoncée du prix des citrons (228), jour de marché (230).

### Décision d'achat (modèle validé)

- Chaque client a un prix maximal, tiré au hasard autour d'un prix de référence ; il achète si le prix affiché est inférieur ou égal, sinon il repart.
- Prix de référence : 1,50 € au départ, augmenté par la chaleur, le niveau du stand, les verres de luxe, la caisse enregistreuse et la réputation. Bonus de chaleur par palier, lisible pour un enfant (décidé) : 18 à 26 °C +0 € ; 26 à 29 °C +0,40 € ; 29 à 32 °C +0,70 € ; plus de 32 °C +1,00 €. Exemples visés : table pliante, gobelet, 22 °C → 1,50 € ; table de luxe, gobelet, 28 °C → 2,50 € ; très belle table, verre de luxe, 33 °C → 4,00 €.
- Clients étrangers (bulles en anglais, allemand, néerlandais) : ils achètent plus. **[Proposition]** prix maximal +20 %, parfois deux verres ; 15 % des clients en juillet, 25 % en août.
- Citronnade tiède (plus de glace) : prix maximal −30 %.

### Réputation

- Un client non servi (rupture, file trop lente, pas le moyen de paiement voulu) repart et nuit à la réputation.
- Les clients félicitent ou font des reproches, en bulles. **[Proposition]** Chaque remarque est un indice lié à une cause : « Trop cher ! » (prix), « Elle est tiède… » (glace), « J'ai attendu longtemps ! » (pressage), « Plus de verres ? » (rupture) ; « Super stand ! », « Bien fraîche ! » (compliments).
- **[Proposition]** Jauge de réputation qui joue sur la demande des jours suivants.

## 10. Glace et froid

- Glace : 10 € les 10 kg (1 € le kg), livrée par le primeur.
- 1 kg refroidit 10 verres.
- Fonte : 10 % de perte par tranche de 4 heures au-dessus de 26 °C, 20 % au-dessus de 32 °C. La glace ne se garde pas au lendemain.
- Sans glace : citronnade tiède, prix maximal −30 %, reproches.
- Le triporteur a un frigo : il permet d'acheter beaucoup moins de glace (décidé). **[Proposition]** Avec le frigo, 1 kg de glace refroidit 50 verres au lieu de 10, et la glace ne fond plus.
- Le frigo ne prolonge pas la fraîcheur d'un verre pressé : elle reste de 30 minutes (décidé).

## 11. Le stand

| Niveau | Stand | Prix | Verres prêts max | Citrons stockés | Clients | Prix de référence | Spécificités |
|---|---|---|---|---|---|---|---|
| 0 | Table pliante | départ | 30 | 5 kg | — | — | chaise ; matières premières dans des sacs posés au sol, sous la table |
| 1 | Table avec rallonges | 40 € | 50 | 8 kg | +5 % | +0,10 € | matières premières dans des sacs posés au sol, sous la table |
| 2 | Table à roulettes et auvent | 150 € | 80 | 12 kg | +10 % | +0,30 € | auvent : plus de clients par forte chaleur, aspect plus qualitatif |
| 3 | Table de luxe | 400 € | 120 | 18 kg | +20 % | +0,60 € | auvent, poignées, pancarte au nom du vendeur ; batterie pour la base du drone |
| 4 | Très belle table | 900 € | 180 | 25 kg | +30 % | +1,00 € | 4 roues, grand auvent, cloche, drapeau au nom du vendeur, belle nappe, ornements, rallonges supplémentaires ; batterie pour le drone |
| 5 | Triporteur de luxe | 2 500 € | 250 | 35 kg | +40 % | +1,50 € | équipements précédents, klaxon « pouet-pouet », rallonges ; frigo (beaucoup moins de glace à acheter) ; batterie pour le presse électrique et le frigo |

Les colonnes Prix à Prix de référence sont validées comme ordre de grandeur et seront ajustées après simulation. La batterie des niveaux 3 et 4 ne recharge que le drone : elle ne permet ni frigo ni presse électrique. La colonne « Verres prêts max » n'a d'effet que si le presse est plus lent que la demande ; c'est pourquoi le presse manuel est lent (§ 7) : les verres pressés d'avance absorbent les pointes, dans la limite de leur fraîcheur de 30 minutes.

## 12. Autres équipements

| Équipement | Prix | Effet |
|---|---|---|
| Presse à manivelle | 30 € **[Hypothèse]** | rendement ×1,5 (environ 15 verres par heure) (décidé) |
| Presse à colonne | 120 € **[Hypothèse]** | rendement ×2 (environ 20 verres par heure) (décidé) |
| Presse électrique | 400 € **[Hypothèse]** | rendement ×3 (environ 30 verres par heure) (décidé) ; triporteur seulement (batterie lourde) |
| Verres de luxe | 60 € les 50 **[Hypothèse]** | réutilisables, +0,50 € sur le prix de référence, 2 % de casse par jour **[Proposition]** |
| Gobelets en carton | 5 € les 100 **[Hypothèse]** | jetables |
| Caisse enregistreuse | 250 € | rassure les clients **[Proposition : +prix de référence, comme l'auvent]** |
| Terminal de paiement (TPE) | 450 € | +30 % de clients (la carte est le moyen préféré) ; 1 % de frais sur la recette par carte. **[Proposition]** 60 % de la recette passe alors par carte |
| Paiement par téléphone | gratuit | +15 % de clients, surtout des jeunes ; 2 % de frais par transaction |
| Drone de livraison | 1 200 € | § 14 |

Les bonus du TPE et du paiement par téléphone sont des clients nouveaux : sans ces équipements, ces clients ne viennent pas, et aucune réputation n'est perdue. **[Proposition]**

## 13. Publicité

| Support | Prix | Durée d'effet |
|---|---|---|
| Tracts | 10 € les 100, 30 € les 600 | le jour de la distribution |
| Affiches | 100 € les 10 | 5 jours, effet décroissant |
| Homme-sandwich | 200 € | la journée |
| Voiture à haut-parleur | 600 € | 8 heures de passage en ville |
| Avion à banderole | 1 000 € | 5 passages en 4 heures |

### Jour spécial

Camille peut décider d'un « Jour spécial » : toutes ses citronnades sont bradées à −30 % pendant la journée (décidé). **[Proposition]**
- Le joueur le décide la veille, au moment de la commande, pour pouvoir commander plus de citrons, de gobelets et de glace.
- Le Jour spécial est annoncé sur l'ardoise (décidé) : dès la veille au soir, Camille y écrit « Demain : Jour spécial, −30 % ! », que les passants lisent en rentrant de la plage ; le jour même, l'ardoise affiche le prix barré et le prix bradé, avec une petite banderole sur le stand.
- Plus de clients achètent, car le prix bradé passe sous leur prix maximal ; la banderole attire en plus +15 % de passants ce jour-là ; la réputation monte un peu.
- Au plus un Jour spécial par semaine : au-delà, les clients attendent la promotion et le bonus de passants disparaît.
- Le bilan du soir compare le bénéfice du Jour spécial à celui d'un jour comparable, pour que Camille voie si la promotion a payé.

Le prix d'une campagne suit son impact. Chaque achat supplémentaire du même support rapporte un peu moins que le précédent (comme en 1985).

## 14. Drone de livraison

- Prix : 1 200 €. Entièrement automatique.
- Une petite base de décollage se fixe sur la table ; le drone s'y recharge. Coût : 10 € d'électricité par jour.
- Le client commande par téléphone ; la commande géolocalise l'acheteur sur la plage. **[Proposition]** Le drone nécessite l'abonnement paiement par téléphone.
- Service premium : 1 € de supplément par verre livré.
- Sans batterie d'appoint (stand de niveau 0 à 2), le drone s'arrête après 10 livraisons dans la journée.
- Rentabilité (décidé) : sans batterie, le drone rapporte environ 13 € nets par jour et ne se rembourse pas dans l'été ; les chiffres restent tels quels. Le conseiller Franz déconseille l'achat tant que Camille n'a pas la table de luxe (niveau 3, avec batterie).
- **[Proposition]** Le drone touche une clientèle de plage, en plus de celle du stand ; il reste au sol par vent fort (donnée du bulletin) ; son débit dépend de la durée d'un aller-retour (laissé au constructeur).
- Animations à soigner : séquence détaillée en annexe.

## 15. Fournisseurs et commandes

- Le primeur de Villers, M. Ranvel, livre vers 9 h. Commande à passer avant 18 h la veille.
- Les prix varient d'un jour à l'autre. **[Proposition]** ±20 % autour de prix moyens : citrons 3 €/kg, sucre 1,50 €/kg, glace 1 €/kg, gobelets 5 € les 100 ; légère hausse en août et par forte chaleur.
- Certains jours, le camion est en retard. **[Proposition]** Il arrive entre 10 h et 12 h ; Camille vend jusque-là le stock de la veille.
- Certains jours, le primeur ne peut pas livrer du tout : un autre livreur dépanne Camille et apporte la commande en camionnette (décidé). **[Proposition]** Livraison entre 9 h 30 et 10 h 30, sans surcoût ; la camionnette est blanche, avec un logo inventé de grossiste.
- Le primeur prévient par message sur le téléphone de Camille (prix, retards).
- Les cinq premiers jours, la commande est assistée : le jeu propose des quantités que le joueur ajuste.

## 16. Interface

- **Tableau de bord** (haut droite), mis à jour à chaque transaction, consultable à tout moment de la journée (décidé). Replié, il montre le minimum en symboles, pour rester compact (décidé) : une pièce pour le chiffre d'affaires du jour, un verre pour le nombre de verres vendus dans la journée et le nombre de verres vendus dans l'heure écoulée (exemple : « 🥤 64 · 12/h »), puis un citron, un morceau de sucre, un gobelet et un glaçon, chacun suivi de sa quantité (exemple : « 🪙 86 € · 🍋 3,5 kg · 🧊 4 kg… », dessinés dans le style du jeu) ; un symbole passe en rouge quand le stock devient bas. Déplié, il montre tout le reste (décidé). **[Proposition : contenu]** recette, verres vendus, clients perdus, citrons, sucre, gobelets et glace restants, paiements carte / téléphone / espèces, pourboires, état du drone (au sol, en vol, en retour). Sur petit écran, il est replié par défaut.
- **Bouton « Business Intelligence »** (décidé) : ouvre des graphes de suivi, consultables à tout moment. Chiffre d'affaires et bénéfice par jour depuis le début de l'été, évolution des stocks (citrons, sucre, gobelets, glace), et la météo de chaque jour en symbole sous l'axe des jours, pour voir l'impact du temps sur les ventes. **[Proposition]** Bâtons pour le chiffre d'affaires et le bénéfice (bénéfice négatif sous l'axe, en rouge), courbes pour les stocks ; petits repères pour les événements, les publicités et les achats d'équipement ; un toucher sur un jour affiche son détail (température, verres vendus, clients perdus, prix du verre). Le conseiller Franz commente parfois un graphe par message (« Regarde : tes meilleurs jours sont les jours de grand soleil »).
- **Coûts du jour** : marchandises, publicité, électricité du drone, frais de carte et de téléphone, casse. Les achats d'équipement sont des investissements, suivis à part.
- **Point mort** : nombre de verres à vendre au prix du jour pour couvrir les coûts du jour ; barre qui se remplit et change de couleur une fois franchie.
- **Voyant d'alerte** : manque de citrons, de sucre, de gobelets, de glace, batterie du drone.
- **Téléphone de Camille** : messagerie inventée (équivalent de WhatsApp) — primeur, conseiller, dons, commandes drone.
- **Bandeau de messages** (bas d'écran) **[Proposition]** : événements brefs (pourboire, don, retour du drone).
- **Bouton vue drone** : la caméra survole la digue et montre Camille au travail ; la vue se déclenche aussi seule, assez souvent. Les animations de plage (baignade, jeux, drapeaux du poste de secours, marée) se voient surtout pendant cette vue. De temps en temps, le drone s'approche du stand et filme Camille au travail en plan rapproché.
- **Plan rapproché sur les actions de Camille** (décidé) : quand Camille fait une action visible, on le voit la faire, et la caméra zoome sur lui quelques secondes avant de revenir à la vue du jeu. **[Proposition]** Actions concernées : écrire sur l'ardoise (nouveau prix, annonce du Jour spécial, premier prix le jour 1), recevoir la livraison, installer un nouvel équipement, accrocher une affiche, compter la caisse le soir. Le temps de jeu est suspendu pendant le zoom, qui dure 2 à 3 secondes et peut être passé d'un toucher.
- **Bandeau d'état** (haut gauche) : jour, date, température, argent.
- En portrait, invitation à tourner l'appareil **[Proposition]**.

### Argent reçu

- Pourboires des clients.
- Dons de temps en temps : grands-parents, oncle Franz (exemple : 20 € pour la cagnotte d'achats). Chaque don est annoncé par un message.

## 17. Approche technique

| Approche | Retenue | Raison |
|---|---|---|
| **A. JavaScript sans bibliothèque**, canvas 2D, modules, sans build | **oui** | Moteur pixel art de cam-anim réutilisable, publication directe sur GitHub Pages, aucune dépendance |
| B. Moteur Phaser | non | Dépendance lourde, moteur de cam-anim non réutilisable |
| C. TypeScript + Vite | non | Étape de build et action de publication en plus |

Rendu du décor :

| Approche | Retenue | Raison |
|---|---|---|
| Perspective dessinée en 2D | non | Caméra fixe, impression de mur |
| **Décor 3D à facettes + sprites 2D**, moteur `poly3d.js` repris de cam-anim (sans bibliothèque), étendu aux sprites triés avec les faces | **oui** | Vraie profondeur, caméra mobile (vue drone réelle), aucune dépendance |
| Three.js (WebGL) | non | Ajoute une bibliothèque, s'éloigne du pixel art |

- Sauvegarde automatique dans `localStorage` ; export et import de la partie dans un fichier.
- Son : bruitages générés par Web Audio (vagues, mouettes, presse-agrume, caisse, bip du TPE, hélices du drone, klaxon) ; jingle de 2 secondes au début de chaque journée ; bouton pour couper le son. Le son s'active au premier toucher (écran titre).

## 18. Début de partie et aide

1. Écran titre avec la digue en fond ; « Touche pour commencer » active le son.
2. Introduction : Camille arrive en skate le 1er juillet ; les grands-parents lui remettent 50 €.
3. Les cinq premiers jours sont guidés. **[Proposition]** Assistance dégressive : jours 1-2 explications et quantités proposées ; jours 3-4 conseils ; jour 5 alertes seulement.
4. Premier bulletin commenté (par le grand-père **[Proposition]**), puis le joueur décode seul.
5. Le conseiller, l'oncle Franz depuis Paris, envoie des messages tout l'été.
6. Conseil du soir (décidé) : chaque soir, après le bulletin, l'oncle Franz envoie un message de conseil pour la commande du lendemain, tout l'été. **[Proposition]** Il commente la météo annoncée (« Demain, la pression monte : il devrait faire chaud ») et suggère des quantités (« Je prendrais 4 kg de citrons et 8 kg de glace ») ; un bouton du message reporte ces quantités dans la commande, que le joueur ajuste ou non. Ses conseils sont bons mais pas parfaits : un joueur qui décode bien le bulletin fait mieux que lui.
7. Action suggérée en journée (décidé) : quand une action serait utile, le jeu la suggère par une bulle de Camille ou un message. **[Proposition]** Exemples : « Il fait plus chaud que prévu : je pourrais monter mon prix ! », « Un car de touristes arrive : je presse des verres d'avance ? », « Plus que 10 gobelets ! ». Au plus une suggestion par heure de jeu ; un toucher sur la suggestion fait l'action.
8. Objectifs de fin d'été (décidé) : pour que les dernières semaines gardent un but après le triporteur. **[Proposition]** Défis affichés dans le carnet : record de recette d'une journée, 100 verres dans la journée, drone remboursé, réputation maximale, palier de la couverture du magazine ; la jauge du palier est visible en cours de partie et le conseiller annonce chaque défi réussi.

Un seul niveau de difficulté.

## 19. Fin de partie

- Le 31 août, un journaliste d'un magazine économique (titre inventé, équivalent de Challenges) vient récompenser Camille.
- L'évaluation porte sur le chiffre d'affaires, le bénéfice et la rentabilité. **[Proposition : définitions]**
  - chiffre d'affaires : ventes de l'été, pourboires et suppléments de livraison compris ;
  - bénéfice : argent final + 50 % de la valeur d'achat du matériel − 50 € de départ − dons reçus ;
  - rentabilité : bénéfice ÷ chiffre d'affaires.
- **[Proposition]** Couverture de magazine avec le portrait de Camille et un titre selon le palier atteint (« Jeune pousse de la digue », « Commerçant prometteur », « Entrepreneur de l'été », « Le roi de la citronnade normande ») ; seuils fixés après simulation. L'article reprend les chiffres de l'été.

### Faillite

- En cas de faillite, le jeu s'arrête et la raison est expliquée (décidé).
- **[Proposition]** Faillite : le soir, Camille n'a plus de quoi vendre le lendemain (stock insuffisant pour un verre complet : citron, sucre, gobelet ou verre) et pas assez d'argent pour le racheter.
- **[Proposition]** L'écran de faillite donne les causes principales, tirées de l'historique : stock perdu (verres non frais, citrons abîmés, glace fondue), prix trop bas ou trop élevé, publicité non rentable, investissement trop tôt. Il propose de recommencer l'été ou de reprendre la sauvegarde d'un jour précédent.

## 20. Laissé au constructeur

- Population de base, rendement du presse manuel, formules exactes de la demande et des bonus, dans le respect des ordres de grandeur ci-dessus ; une simulation d'un été complet doit vérifier que le triporteur est atteignable vers la mi-août par un joueur qui gère bien.
- Table de correspondance bulletin → météo réelle, et générateur de météo des 62 jours, borné (été équilibré, § 8).
- Découpage du code, format de sauvegarde, dessin des sprites et décors, bruitages.
- Dictionnaire du Scrooble : liste de mots français courants, sous licence libre compatible avec un dépôt public.
- Fréquence et choix des animations de passants (annexe), dans la limite d'un rendu fluide sur téléphone.
