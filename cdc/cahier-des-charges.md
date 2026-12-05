# Citronnade — cahier des charges

Date : 2026-12-02 · Statut : validé

Légende : toutes les règles sont validées par le commanditaire (l'oncle Franz). **[Hypothèse]** = chiffre provisoire, à ajuster après simulation.

Annexes :
- [`animations-passants.md`](animations-passants.md) — catalogue des animations (267 entrées) et séquence du drone de livraison.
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

**Anti-objectifs (échec même si le jeu fonctionne)**
- Reproduire un jeu existant (nom, personnages, décors, musique reconnaissables).
- Afficher de vraies marques (Amazon, WhatsApp, Challenges, Citroën) : le jeu est public, les logos sont remplacés par des équivalents inventés et reconnaissables. Exception décidée : les insignes de l'État (logo de la Marine nationale, cocardes, pavillons, numéro de coque du Charles de Gaulle) sont affichés.
- Une demande qui devient infinie ou négative (défaut de la formule de 1985).

## 3. Contraintes

- Publication sur GitHub Pages, depuis un dépôt public ; jeu en ligne seulement (pas d'installation ni de mode hors ligne).
- JavaScript sans bibliothèque ni outil de build (approche retenue, § 17).
- Navigateurs récents sur PC, tablette et téléphone ; jeu en paysage, commandes à la souris et au doigt.
- Appareil cible : une tablette récente (moins de 5 ans), à 30 images par seconde ; sur un appareil plus lent, le jeu réduit le nombre de passants et d'effets.
- Sauvegarde dans `localStorage` (pas de cookie : non enregistré en `file://` par Chrome et limité à 4 Ko).
- Durée d'une journée de jeu : environ 5 minutes en accéléré.

## 4. Cadre temporel

- Période : du jeudi 1er juillet au mardi 31 août, soit 62 journées. Année calendaire : 2027.
- Journée de vente : 9 h – 21 h. Avec 5 minutes par journée, une heure de jeu dure 25 secondes.
- Pause automatique pendant le bulletin météo et l'écran de commande du soir : le temps s'arrête, l'enfant n'est pas pressé et ne rate pas de ventes.
- Le bouton pause ouvre un menu : « Reprendre » et « Recommencer l'été ». Recommencer demande une confirmation, efface la partie (le record est gardé) et ramène à l'écran titre, qui propose aussi « Recommencer l'été ». Messages et panneaux attendent la fin de la pause.
- Bouton d'avance rapide, utile les jours de pluie.

### Déroulement d'une journée

| Heure | Événement |
|---|---|
| 9 h | Camille arrive (animation n° 273) : en skate, casque sur la tête et sac au dos, ou à pied les jours de pluie (ciré, parapluie, skate sous le bras). Il pose son skate (et son casque), puis déplie le stand : table, chaise, ardoise, verres. Le stand ouvre vers 9 h 25 ; les passants arrivés avant attendent l'ouverture, sans perte de réputation. |
| 9 h – 9 h 30 | Le primeur livre la commande de la veille avec son camion à tôle ondulée (on le voit monter tout doucement sur la digue par la rampe d'accès, se garer le long de la promenade, puis repartir après la livraison), qui doit bien ressembler à un Citroën Type H (silhouette fidèle, sans logo de marque), portant l'inscription « Primeur Ranvel – Villers-sur-Mer » ; il parle à Camille une fois le stand déplié. Le matériel spécial arrive par une camionnette de livraison (logo inventé). |
| 9 h – 21 h | Vente en temps accéléré, en 3 tranches météo de 4 heures. |
| en journée | Le joueur peut préparer la commande du lendemain. il peut aussi changer le prix, presser des verres d'avance, lancer une publicité du jour, consulter le carnet météo, fermer plus tôt. |
| 17 h | Bulletin météo marine pour le lendemain, sur la petite radio posée sur le stand ; le temps est en pause pendant le bulletin. La maquette 4 (radio chez les grands-parents) est à reprendre dans ce sens. |
| fin d'après-midi | Rappel des tâches du soir, tout l'été. Vers 16 h 30, une petite liste à cocher s'affiche sur le téléphone de Camille : écouter la météo de 17 h, vérifier les stocks, passer la commande avant 18 h, choisir la publicité du lendemain. Chaque tâche se coche d'elle-même quand elle est faite ; à 17 h 45, si la commande n'est pas passée, le téléphone vibre et le voyant d'alerte clignote. |
| avant 18 h | Commande au primeur pour le lendemain (citrons, sucre, gobelets, glace). les achats d'équipement se font aussi le soir et arrivent le lendemain. |
| soir | Bilan de la journée, remarques des clients, Camille range tout son matériel dans sa petite remorque (rien ne reste sur la digue la nuit) et rentre en skate en la tirant (à pied, skate sous le bras, s'il est venu à pied sous la pluie). La nuit tombe à l'écran : le ciel passe à l'orange puis au bleu nuit, les réverbères de la digue et les fenêtres des villas s'allument, le casino s'illumine. Le coucher du soleil suit le vrai calendrier de Villers (vers 22 h début juillet, vers 20 h 45 fin août) : en août, Camille plie le stand à la tombée du jour. Puis la date bascule à l'écran : une page de calendrier se tourne (« Jeudi 1er juillet » → « Vendredi 2 juillet ») avec un petit bruit de page, avant le lever du jour sur la digue à 9 h. Le 14 juillet, la vente se prolonge jusqu'à 23 h pour le feu d'artifice ; la météo de la tranche 17 h – 21 h continue jusqu'à 23 h. |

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

- Décor en 3D à facettes, personnages en sprites 2D placés dans la scène et mis à l'échelle selon la distance. La caméra peut bouger : vue de jeu de trois quarts, vue drone en survol, vue au ras de la promenade.
- Décor d'après la digue réelle (photos) : large promenade pavée de briques rouges, muret blanc arrondi côté plage, digue surélevée d'environ 2,5 m au-dessus de la plage, cabines toutes blanches alignées en contrebas (murs, toits et portes ; dos à la promenade, toits au niveau du muret), grands lampadaires blancs à deux bras, mâts à drapeaux, jardinières, bancs, villas normandes à colombages côté ville, plage, mer avec bateaux. Falaises des Vaches Noires au loin à l'ouest ; côte du Havre au nord-est.
- Par beau temps, silhouette fine et brumeuse du Havre sur l'horizon, à gauche de la vue de jeu (nord-nord-est, à 20 km : falaise de la Hève, tour de Saint-Joseph, grues, cheminée, porte-conteneurs ; lumières le soir, rien sous la pluie), et, par vent faible à modéré, des voiliers, catamarans de plage, dériveurs et planches à voile qui tirent des bords (peu le matin tôt et le soir), deux catamarans et deux dériveurs posés en haut de la plage.
- Le stand de Camille est sur la digue côté casino, à environ 1 km à l'est des Vaches Noires. La vue drone peut partir des falaises et longer la plage jusqu'au stand.
- En vue drone, on voit les vraies rues de Villers (chaussées, trottoirs, passages piétons près de la digue), d'après le plan d'OpenStreetMap calé sur la digue et le casino, avec les maisons et les villas le long des rues et l'église Saint-Martin à sa place ; plan des rues © contributeurs OpenStreetMap (licence ODbL), mentionné dans les crédits.
- Matériel emporté : chaque matin, Camille arrive avant 9 h en tirant une petite remorque (table pliée, caisse de citrons, glacière, ardoise), pose skate et casque, et installe le stand en quatre allers-retours, sans retarder l'ouverture ; le soir il range tout et repart avec. La nuit, l'emplacement du stand est vide.
- Repères de Villers dans la vue de jeu : petite plaque émaillée bleue « Villers-sur-Mer » sur le premier réverbère (discrète), sans panneau d'entrée de ville sur la digue, affiches et panneaux à vrai texte lisible (affiche du jour, tournoi, marées, mise à l'eau).
- Cabines de plage : toutes blanches, comme à Villers, de près comme de loin ; ce qui est sur la plage derrière elles (parasols, vacanciers) est caché par elles.
- Ambiance du matin : le tracteur cribleur nettoie la plage au pas (environ 2 h 20 à partir de 9 h) ; une reprise du centre équestre longe la plage sur le sable mouillé la plupart des matins secs.
- Bout est de la digue, à une cinquantaine de mètres à l'est du stand (au loin à droite de la vue de jeu) : la promenade et le muret se prolongent jusqu'à une cale de mise à l'eau, rampe en béton de 4 m de large qui descend de la promenade à la plage en pente douce (environ 14 %), avec murets latéraux, bordures, dalles striées et algues en bas, un panneau « Mise à l'eau » et un tracteur garé à côté (sans marque). Encore un peu plus à l'est, sur un terre-plein au niveau de la promenade, un petit terrain de pétanque en sable clair (12 × 4 m) bordé de bois, avec un banc, une poubelle et un tamaris. Au-delà : parking, prairie, rue et colline. Animations n° 270 (voiture et bateau sur la cale), n° 271 (tracteur) et n° 272 (pétanque). Le survol du drone alterne entre le trajet depuis les Vaches Noires et un trajet depuis le large à l'est, au-dessus de la cale et du terrain.
- À Villers, une rangée de mâts porte les drapeaux des 27 pays membres de l'Union européenne ; on ne les montre qu'en vue drone, pas dans la vue de jeu. Mâts alignés le long de la digue côté casino, avec le drapeau européen et le drapeau français au centre, flottant selon le vent du jour.
- Rendu 3D en 960×540 ; personnages dessinés en formes arrondies (moins pixelisés).
- Le ciel, la lumière et la mer suivent la météo et l'heure (matin, grosse chaleur, pluie, coucher de soleil, nuit du 14 juillet).
- L'état de la mer correspond à la météo du jour et au bulletin lu la veille : calme (mer lisse, bleu soutenu, scintillement), peu agitée (petites vagues), agitée (vagues plus hautes, moutons blancs, couleur plus sombre, ressac sur la plage) ; sous la pluie, mer grise. La mer bouge en continu, même en pause : crêtes et moutons qui avancent vers le rivage, ressac qui monte sur le sable et se retire, reflets qui scintillent ; mouvement presque nul par mer calme, plus fort par mer agitée, atténué la nuit.
- Le matin, la plage est très belle et la lumière magnifique (rendu validé sur `maquettes/matin.html`). Soleil bas à l'est (à droite de la vue de jeu), lumière dorée et douce, longues ombres des passants et des cabines vers l'ouest, mer calme qui scintille, sable mouillé qui reflète le ciel, plage presque vide. À midi, lumière blanche et ombres courtes ; le soir, soleil couchant au nord-ouest, côté Vaches Noires.
- Camille : sprite de cam-anim (environ 18×34 px), tenue d'été.
- Les personnages sont des sprites 2D dessinés en formes arrondies, peu pixelisés (maquettes `personnages.js`), avec les mêmes encombrements que les sprites de cam-anim.
- Les personnages animés sont très variés. Un générateur combine : âge (bébé en poussette, enfant, adolescent, adulte, personne âgée, avec canne ou en fauteuil roulant), corpulence et taille, couleur de peau, coiffure et couleur de cheveux (dont chauves, barbes, tresses, chignons), tenues selon la météo et l'heure (maillot, robe d'été, short, chemise, coupe-vent et ciré par temps gris), accessoires (chapeau, casquette, lunettes de soleil, sac de plage, serviette, glacière, cerf-volant, ballon, poussette, vélo, trottinette, chien en laisse), groupes (couples, familles, bandes d'amis, colonies), démarches et vitesses différentes. Les personnages récurrents (grands-parents, M. Ranvel, boulanger, maître-nageur, policier…) gardent une apparence fixe.
- Sous la pluie, passants et clients portent un ciré (jaune, rouge ou bleu, capuche parfois) et, pour une partie d'entre eux, des bottes de pluie ; quelques-uns gardent un parapluie. La règle vaut pour toute tranche de pluie, dès la V1. Camille, lui, porte un ciré jaune citron (bottes bleues quand il arrive à pied), au stand comme sur la promenade.
- Repères locaux possibles : ligne du méridien de Greenwich sur la digue, clin d'œil au Paléospace.
- Marée : la plage change avec la marée. À marée basse, l'estran se découvre loin, avec de petites rivières et des flaques sur le sable mouillé. Deux marées basses par jour, décalées d'environ 50 minutes d'un jour à l'autre ; elles déclenchent les animations d'estran (pêcheurs aux filets, détecteur de métaux, crabes, char à voile).
- Référence visuelle : `maquettes/digue3d.html` (approche 3D retenue) et `maquettes/galerie3d.html` pour les animations.

### Données sur Villers-sur-Mer

| Donnée | Valeur | Source |
|---|---|---|
| Population permanente (hiver) | environ 2 440 habitants (population municipale ; 2 470 en population totale) ; en baisse d'environ 1,3 % par an | INSEE, base Banatic du ministère de l'Intérieur |
| Population en été | environ 25 000 personnes, soit près de dix fois plus | estimation de presse (revue Conflits), non officielle |
| Résidences secondaires | plus de 80 % des logements | revue Conflits |

 La population de l'été module l'affluence sur la digue : environ 15 000 personnes début juillet, 25 000 du 14 juillet au 15 août, puis une baisse jusqu'à environ 12 000 fin août. Ce facteur s'ajoute à ceux de la météo, du week-end et des fériés.

## 6. Situation de départ

- Argent : 50 €, donnés par les grands-parents.
- Matériel : table pliante, chaise, presse-agrume manuel, 50 gobelets en carton.
- Stock : 2 kg de citrons (80 verres), 1 kg de sucre (100 verres). Les 50 gobelets limitent volontairement le premier jour à 50 verres : les clients disent « Plus de verres ? » et le joueur apprend à équilibrer sa commande.
- Affichage des prix : Camille n'a pas d'ardoise au départ. Le premier jour, le policier municipal lui rappelle qu'il faut afficher ses prix, puis le maire lui offre une ardoise (n° 256). L'ardoise affiche ensuite le prix du jour.
- Glace : aucune commande n'a pu être passée la veille ; Camille n'a pas de glace le premier jour.
- Premier matin : M. Ranvel vient à pied, sans son camion et sans rien apporter, car il n'y a rien à livrer (les citrons et le sucre du départ viennent des grands-parents). Il vient juste se présenter et raconter son métier de primeur (le marché, les citrons qu'il choisit, ses tournées du matin, commande la veille avant 18 h et livraison vers 9 h).
- Le 1er juillet, Camille arrive sur la digue en skateboard avec son matériel.

## 7. Production

- Un verre demande 10 g de sucre (règle de 1985).
- Un citron fait 5 verres (règle de 1985). Avec environ 8 citrons au kilo, 1 kg de citrons ≈ 40 verres **[Hypothèse]**.
- Un verre consomme un gobelet (jetable) ou un verre de luxe (réutilisable).
- Le presse manuel (presse-main) permet 30 citronnades par heure. La simulation montre que ce débit suffit presque toujours : les autres presses servent surtout à tirer plus de jus de chaque citron (§ 12).
- Une citronnade doit être refroidie (§ 10).
- Pressage et service sont automatiques : le joueur ne fait pas de geste pour presser ; il règle le prix, le stock, la publicité et les commandes.
- Conservation des stocks : les citrons se gardent 3 jours, puis s'abîment ; le sucre, les gobelets et les verres de luxe se gardent ; un verre pressé non vendu est perdu au bout de 30 minutes de jeu, car il n'est plus frais ; la glace ne se garde pas (§ 10). Les coûts du jour comptent les marchandises consommées ou perdues dans la journée.

## 8. Météo et bulletin

- La météo évolue par tranches de 4 heures.
- Été équilibré : la météo des 62 jours est tirée au hasard selon la graine de la partie, mais bornée pour que la chance ne pèse pas plus que le talent. Été un peu plus chaud que la côte réelle (V2) : maximale médiane vers 25 °C. Le nombre de tranches à demande importante ou exceptionnelle reste dans une fourchette fixée par simulation, 35 à 60 sur les 186 de l'été ; jamais plus de 4 jours de pluie d'affilée ; au moins 2 beaux jours par semaine. Le 14 juillet est fixé après le tirage (toujours très beau, 30 °C l’après-midi, bulletin de la veille juste) : les autres jours de l’été restent ceux tirés pour la graine, et les plans de tout l’été (invitations, motards, fleurs, animations tirées avec un écart entre deux jours) se calculent sur le temps tiré. La simulation a montré qu'un été entièrement au hasard pouvait diviser le bénéfice d'un bon joueur par deux (été pourri) ou le multiplier par 2,5 (canicule).
- Demande selon la tranche :

| Conditions | Demande |
|---|---|
| Pluie, ou moins de 18 °C | nulle |
| 18 à 26 °C | modérée |
| 26 à 32 °C | importante |
| Plus de 32 °C | exceptionnelle |

- Le bulletin doit être simple à décoder pour un enfant de 8 ans. Il se limite à quatre indices, chacun affiché aussi en pictogramme : pression (flèche qui monte ou descend), vent (drapeau plus ou moins tendu), nuages (dessin du type de nuage), mer (vagues calmes ou agitées). Le carnet contient un aide-mémoire illustré, donné par le grand-père, du type « pression qui monte + petits nuages ronds = beau et chaud ». Les règles sont fiables environ 9 fois sur 10, pour garder une petite part de surprise.
- Chaque soir, Camille écoute la météo marine sur une petite radio. La prévision du lendemain est exprimée en données à décoder (les quatre indices ci-dessus), avec le ton de la météo marine. Le bulletin ne dit jamais « il fera beau ».
- Un carnet de bord garde chaque bulletin à côté du temps réellement observé, pour apprendre les corrélations.
- Le constructeur définit la table de correspondance entre données du bulletin et météo réelle, cohérente avec la météorologie (anticyclone, cumulus de beau temps, cirrus annonçant une dégradation, etc.).

## 9. Demande et clients

### Nombre de clients potentiels

Population de base × facteur météo de la tranche × affluence selon l'heure × calendrier (week-end, fériés) × (1 + somme des bonus d'équipement) × publicité × réputation × événements × hasard. Les bonus sont détaillés aux § 11 à 13.

Affluence selon l'heure (moyenne 1 sur la journée) : peu de monde le matin (× 0,3 à 9 h), de plus en plus vers midi, digue chargée l'après-midi, et la plus grosse affluence vers 17 h (× 1,65), quand tout le monde quitte la plage ; puis × 1,2 à 18 h et × 0,85 à 20 h.

Combinaison des bonus : les bonus d'équipement (stand, TPE, paiement par téléphone) s'additionnent entre eux ; par exemple stand +40 %, TPE +30 % et téléphone +15 % donnent +85 %. Ce total est ensuite multiplié par la météo, le calendrier, la publicité et la réputation.

### Événements qui modifient l'affluence

- Grève ou panne du train Paris – Deauville, un jour dans l'été : moins de Parisiens sur la côte, mais l'impact reste faible car la plupart des vacanciers viennent à Villers en voiture. −5 % de clients ce jour-là (−8 % un samedi, jour d'arrivée), annoncé la veille par la radio et par un message du conseiller.
- Incident sur le petit train Deauville – Villers : il peut aussi être en panne ou supprimé un jour, avec peu d'impact. −2 % de clients ce jour-là ; les deux incidents peuvent se cumuler.
- Grands jours de foule : Tour de France le 5 juillet (clients potentiels ×5, promeneurs de la digue ×5), porte-avions Charles de Gaulle (×2 et promeneurs ×3 pendant ses quatre jours), 14 juillet (promeneurs ×60 dès 11 h).

### Calendrier des événements

Règles :
- Environ un grand événement tous les deux jours sur les 62 journées, en plus de l'ambiance quotidienne.
- Tout événement qui modifie la demande est annoncé la veille (radio, journal, affiche, message), avant la commande de 18 h ; seuls les incidents imprévisibles (voilier échoué, feu de poubelle, hélicoptère de secours) arrivent sans annonce.
- Jamais deux grands événements le même jour, au moins un par semaine.
- Les événements à date fixe restent à leur date ; les autres sont mélangés à l'intérieur de leur semaine selon la graine de la partie, pour qu'une deuxième partie ne soit pas identique. Le festival de cerfs-volants, la course à pied et la course cycliste tombent toujours un samedi ou un dimanche.
- Une même animation d'ambiance ne revient pas avant 3 jours.

Calendrier de référence (numéros du catalogue `animations-passants.md`) :

| Semaine | Jour | Événement |
|---|---|---|
| 1 | J1 jeu 1 juil. | Arrivée de Camille en skate ; le policier rappelle l'affichage des prix, le maire offre l'ardoise (256) (date fixe) |
| | J3 sam 3 | Grands départs du week-end (223) |
| | J4 dim 4 | 4 juillet : grand concours de châteaux de sable, drapeau américain hissé (255, date fixe) ; fête de l'Indépendance américaine (289, date fixe) : demande ×1,1, touristes américains (casquettes, drapeaux étoilés, appareils photo) qui commandent six verres au stand (vente de groupe), drapeaux américains et français sur les réverbères ; une du journal « Les Américains fêtent l'Indépendance sur la Côte Fleurie », qui annonce le Tour pour le lendemain |
| 2 | J5 lun 5 | Tour de France à Villers (288, date fixe, annoncé la veille) : demande ×5 (ventes simulées environ cinq fois celles d'un jour ordinaire par beau temps), promeneurs ×5 ; spectateurs des deux côtés de la promenade avec drapeaux, caravane publicitaire vers 11 h 30 (chars aux marques inventées, objets géants, casquettes et bonbons lancés), peloton vers 13 h (motos, voiture de direction, maillot jaune en tête, voitures d'équipe avec vélos sur le toit, voiture-balai, hélicoptère de la télévision) ; Camille débordé mais il tient le coup (290) ; une du journal |
| | J6 mar 6 | Groupe de joggeurs (213) : demande +15 %, deux joggeurs reviennent vers 11 h 15 commander huit verres pour le club |
| | J8 jeu 8 | Marchand de glaces concurrent (68) |
| | J10 sam 10 | Tournoi de beach-volley (224) |
| 3 | J12 lun 12 | Colonie de vacances (231) |
| | J13 mar 13 | Veille du 14 juillet (13 et 14 : aucun drone, ni livraison ni vue drone) : vers midi, répétition de la Patrouille de France, 8 Alpha Jet bas devant la plage, sans fumées (réservées au 14 juillet), et séquence cockpit (le leader : « On voit Camille, le vendeur de citronnade. », un équipier au salut militaire : « Respect à ce petit. », « C’est un exemple pour tous. ») (281) ; l’après-midi, une équipe de télévision installe son camion régie et ses caméras sur la digue, puis interviewe Camille (284) |
| | J14 mer 14 | Fête nationale : toujours très beau, 30 °C (dans toutes les parties, bulletin de la veille toujours juste) ; digue pavoisée, fanfare, Patrouille de France, retraite aux flambeaux, feu d'artifice (date fixe) ; foule : clients potentiels ×6,3 toute la journée : ventes environ huit fois celles d’un jour ordinaire ; soixante fois plus de promeneurs sur la digue dès 11 h, jusque devant le stand, qu’on voit à peine ; le soir, plage pleine pour le feu d’artifice ; à 9 h, reportage télévisé en vignette (286) ; six Rafale côte à côte vers 10 h puis trois fois dans la journée (283), trois A400M lents au-dessus de la mer peu après le premier passage (285) ; vers 11 h, quatre hélicoptères NH90 gris en échelon longent lentement la plage, bas au-dessus de la mer, rotors qui tournent, « Quatre hélicoptères ! » (291) ; la Patrouille passe cinq fois de 13 h à 16 h 30, photos des touristes en plein écran, « Vive l’armée ! » ; caméras de télévision en place toute la journée |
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
| 6 | J33 – J36 lun 2 – jeu 5 août | Trampolines du club Dickey (214) ; un matin, Dickey, la mascotte du club, vient saluer Camille (267) |
| | J35 mer 4 | Tournage d'un film (240) |
| | J37 – J40 ven 6 – lun 9 | Porte-avions Charles de Gaulle au large pendant quatre jours (jamais du 13 au 15 juillet ni le 15 août) : demande ×2, promeneurs ×3 ; passage du Rafale le premier jour (221) ; plusieurs Rafale appontent chaque jour (247) ; patrouilles de 2 à 4 Rafale qui passent bas au-dessus de la plage plusieurs fois par jour, passants aux jumelles (287) ; annoncé la veille par le marchand de journaux (222) |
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
- Prix de référence : 1,50 € au départ, augmenté par la chaleur, le niveau du stand, les verres de luxe, la caisse enregistreuse et la réputation. Bonus de chaleur par palier, lisible pour un enfant : 18 à 26 °C +0 € ; 26 à 29 °C +0,40 € ; 29 à 32 °C +0,70 € ; plus de 32 °C +1,00 €. Exemples visés : table pliante, gobelet, 22 °C → 1,50 € ; table de luxe, gobelet, 28 °C → 2,50 € ; très belle table, verre de luxe, 33 °C → 4,00 €.
- Clients étrangers (bulles en anglais, allemand, néerlandais) : ils achètent plus. prix maximal +20 %, parfois deux verres ; 15 % des clients en juillet, 25 % en août.
- Citronnade tiède (plus de glace) : prix maximal −30 %.

### Visites de groupe des animations

- Ce qu'on voit au stand se vend vraiment : quand une animation montre quelqu'un qui commande (cinq cyclistes, la serveuse du casino et son plateau de six, la famille de six, les scouts et leur pichet, la colonie et ses dix verres, les bénévoles, Dickey et ses copains, le client célèbre et sa file de curieux, un enfant, un nageur, un motard…), la vente compte dans la recette, les verres vendus et le stock (citrons, sucre, gobelets ou verres de luxe, glace). Liste et quantités : `src/sim/groups.js` et la colonne Effet de `animations-passants.md`.
- Le nombre dit dans la bulle est le nombre vendu. Un pichet vaut 8 à 10 verres : « On s'est cotisés pour en boire plein ! », et Camille annonce le nombre de verres.
- La simulation fixe le jour, la minute de la commande et la quantité, d'après la graine, le jour et l'état du matin ; l'animation se place autour : la réponse de Camille tombe à la minute de la vente.
- Service : Camille sert au plus 2 verres par minute, dès qu'ils sont pressés, au prix payé du moment (ardoise, Jour spécial −30 %), en espèces. La barre de suivi monte pendant la visite et les gestes de service s'enchaînent.
- Le groupe attend au plus 20 minutes. Si le stock s'épuise ou que l'attente est dépassée, il repart avec les verres déjà servis : Camille s'excuse (« Désolé, je n'en ai plus que trois ! ») et seuls les verres servis se voient.
- Un groupe ne compte ni dans les clients perdus, ni dans la réputation, ni dans les remarques.
- Le groupe fait partie de la foule du jour : dans l'heure qui suit sa commande, il passe un passant de moins par verre commandé. La recette monte pendant la visite et l'équilibre reste celui d'avant (`node tools/simulate-summer.js`, 200 étés : l'expert finit « roi » dans 62 % des étés au lieu de 60,5 %, triporteur vers le jour 48).
- Pas de visite pendant une fermeture du stand (arrivée de Camille, tour en skate, mini-jeu), ni autour du camion de M. Ranvel (matin ou express), ni le jour 1. Deux commandes de groupe sont espacées d’au moins 80 minutes. Il y a au plus une visite vendeuse du catalogue des clients et un client du catalogue des passants par jour (équilibre : `node tools/simulate-summer.js`).

### Réputation

- Un client non servi (rupture, file trop lente, pas le moyen de paiement voulu) repart et nuit à la réputation.
- Les clients félicitent ou font des reproches, en bulles. Chaque remarque est un indice lié à une cause : « Trop cher ! » (prix), « Elle est tiède… » (glace), « J'ai attendu longtemps ! » (pressage), « Plus de verres ? » (rupture) ; « Super stand ! », « Bien fraîche ! » (compliments).
- Jauge de réputation de 0 à 100, départ à 50 ; elle module la demande des jours suivants de −20 % (réputation 0) à +20 % (réputation 100).
- File d'attente : un client attend au plus 3 minutes de jeu ; au-delà, il repart (« J'ai attendu longtemps ! ») et la réputation baisse.
- La variation du soir dépend du taux de service (visé : 9 clients sur 10, verres tièdes pénalisés) et du nombre de clients de la journée, servis ou perdus : pleine à partir de 30 clients, proportionnelle en dessous. Une petite journée (pluie, peu de clients) bouge peu la jauge, une grosse journée beaucoup ; 4 clients perdus sur 4 coûtent moins d'un point.

## 10. Glace et froid

- Glace : 10 € les 10 kg (1 € le kg), livrée par le primeur.
- 1 kg refroidit 10 verres.
- Fonte : 10 % de perte par tranche de 4 heures au-dessus de 26 °C, 20 % au-dessus de 32 °C. La glace ne se garde pas au lendemain.
- Sans glace : citronnade tiède, prix maximal −30 %, reproches.
- Le triporteur a un frigo : il permet d'acheter beaucoup moins de glace. Avec le frigo, 1 kg de glace refroidit 50 verres au lieu de 10, et la glace ne fond plus.
- Pas de limite de stockage pour la glace : elle fond, ou se perd le soir.
- Le frigo ne prolonge pas la fraîcheur d'un verre pressé : elle reste de 30 minutes.

## 11. Le stand

| Niveau | Stand | Prix | Verres prêts max | Citrons stockés | Clients | Prix de référence | Spécificités |
|---|---|---|---|---|---|---|---|
| 0 | Table pliante | départ | 30 | 5 kg | — | — | chaise ; matières premières dans des sacs posés au sol, sous la table |
| 1 | Table avec rallonges | 40 € | 50 | 8 kg | +5 % | +0,10 € | matières premières dans des sacs posés au sol, sous la table |
| 2 | Table à roulettes et auvent | 150 € | 80 | 12 kg | +10 % | +0,30 € | auvent : plus de clients par forte chaleur, aspect plus qualitatif |
| 3 | Table de luxe | 400 € | 120 | 18 kg | +20 % | +0,60 € | auvent, poignées, pancarte au nom du vendeur ; batterie pour la base du drone |
| 4 | Très belle table | 900 € | 180 | 25 kg | +30 % | +1,00 € | 4 roues, grand auvent, cloche, drapeau au nom du vendeur, belle nappe, ornements, rallonges supplémentaires ; batterie pour le drone |
| 5 | Triporteur de luxe | 2 500 € | 250 | 35 kg | +40 % | +1,50 € | équipements précédents, klaxon « pouet-pouet », rallonges ; frigo (beaucoup moins de glace à acheter) ; batterie pour le presse électrique et le frigo |

Les colonnes Prix à Prix de référence sont validées comme ordre de grandeur et seront ajustées après simulation. La batterie des niveaux 3 et 4 ne recharge que le drone : elle ne permet ni frigo ni presse électrique. La colonne « Verres prêts max » sert surtout aux pointes du 14 juillet et des grands événements.

## 12. Autres équipements

| Équipement | Prix | Effet |
|---|---|---|
| Presse à manivelle | 15 € **[Hypothèse]** | +10 % de verres par kg de citrons ; 40 verres par heure |
| Presse à colonne | 40 € **[Hypothèse]** | +20 % de verres par kg de citrons ; 50 verres par heure |
| Presse électrique | 90 € **[Hypothèse]** | +30 % de verres par kg de citrons ; 70 verres par heure ; triporteur seulement (batterie lourde) |
| Verres de luxe | 60 € les 50 **[Hypothèse]** | réutilisables, +0,50 € sur le prix de référence, 2 % de casse par jour |
| Gobelets en carton | 5 € les 100 **[Hypothèse]** | jetables |
| Caisse enregistreuse | 250 € | rassure les clients : +0,20 € sur le prix de référence |
| Terminal de paiement (TPE) | 450 € | +30 % de clients (la carte est le moyen préféré) ; 1 % de frais sur la recette par carte. 60 % de la recette passe alors par carte |
| Paiement par téléphone | gratuit | +15 % de clients, surtout des jeunes ; 2 % de frais par transaction |
| Drone de livraison | 1 200 € | § 14 |

Le matériel acheté ne se revend pas ; le bilan de fin d'été compte 50 % de sa valeur d'achat.

Les bonus du TPE et du paiement par téléphone sont des clients nouveaux : sans ces équipements, ces clients ne viennent pas, et aucune réputation n'est perdue.

## 13. Publicité

| Support | Prix | Durée d'effet | Effet sur les clients |
|---|---|---|---|
| Tracts | 10 € les 100, 30 € les 600 | le jour de la distribution | +10 % (100 tracts), +25 % (600 tracts) |
| Affiches | 100 € les 10 | 5 jours, effet décroissant | +15 %, puis +12, +9, +6, +3 % |
| Homme-sandwich | 200 € | la journée | +20 % |
| Voiture à haut-parleur | 600 € | 8 heures de passage en ville | +35 % pendant 8 heures |
| Avion à banderole | 1 000 € | 5 passages en 4 heures | +60 % pendant 4 heures |

Un même support acheté plusieurs fois le même jour rapporte 30 % de moins à chaque achat. Effets de départ, à ajuster par simulation.

### Jour spécial

Camille peut décider d'un « Jour spécial » : toutes ses citronnades sont bradées à −30 % pendant la journée.
- Le joueur le décide la veille, au moment de la commande, pour pouvoir commander plus de citrons, de gobelets et de glace.
- Le Jour spécial est annoncé sur l'ardoise : dès la veille au soir, Camille y écrit « Demain : Jour spécial, −30 % ! », que les passants lisent en rentrant de la plage ; le jour même, l'ardoise affiche le prix barré et le prix bradé, avec une petite banderole sur le stand.
- Plus de clients achètent, car le prix bradé passe sous leur prix maximal ; la banderole attire en plus +40 % de passants ce jour-là ; la réputation monte un peu.
- Objectif d'équilibre **[Hypothèse]** : une promotion sincère (−30 % sur le prix habituel, sans relever le prix affiché avant) rapporte un peu plus qu'un jour comparable, surtout un jour chaud ; relever le prix avant la promotion rapporte davantage, au joueur qui sait calculer.
- Le conseil de l'oncle Franz tient compte d'un Jour spécial choisi pour le lendemain : prix bradé et passants de la banderole, donc des quantités plus grandes.
- Au plus un Jour spécial par semaine : au-delà, les clients attendent la promotion et le bonus de passants disparaît.
- Le bilan du soir compare le bénéfice du Jour spécial à celui d'un jour comparable, pour que Camille voie si la promotion a payé.

Le prix d'une campagne suit son impact. Chaque achat supplémentaire du même support rapporte un peu moins que le précédent (comme en 1985).

## 14. Drone de livraison

- Prix : 1 200 €. Entièrement automatique.
- Une petite base de décollage se fixe sur la table ; le drone s'y recharge. Coût : 10 € d'électricité par jour.
- Le client commande par téléphone ; la commande géolocalise l'acheteur sur la plage. Le drone nécessite l'abonnement paiement par téléphone.
- Service premium : 1 € de supplément par verre livré.
- Sans batterie d'appoint (stand de niveau 0 à 2), le drone s'arrête après 10 livraisons dans la journée.
- Rentabilité : sans batterie, le drone rapporte environ 13 € nets par jour et ne se rembourse pas dans l'été ; les chiffres restent tels quels. Le conseiller Franz déconseille l'achat tant que Camille n'a pas la table de luxe (niveau 3, avec batterie).
- Le drone touche une clientèle de plage, en plus de celle du stand ; il reste au sol par vent fort (donnée du bulletin) ; son débit dépend de la durée d'un aller-retour (laissé au constructeur).
- Animations à soigner : séquence détaillée en annexe.

## 15. Fournisseurs et commandes

- Le primeur de Villers, M. Ranvel, livre vers 9 h. Commande à passer avant 18 h la veille.
- Unités de commande : citrons au kg, sucre au kg, gobelets par 100, glace au kg (1 € le kg) ; chaque quantité se règle avec des boutons + et −.
- Les prix varient d'un jour à l'autre. ±20 % autour de prix moyens : citrons 3 €/kg, sucre 1,50 €/kg, glace 1 €/kg, gobelets 5 € les 100 ; légère hausse en août et par forte chaleur.
- Certains jours, le camion est en retard. Il arrive entre 10 h et 12 h ; Camille vend jusque-là le stock de la veille.
- Certains jours, le primeur ne peut pas livrer du tout : un autre livreur dépanne Camille et apporte la commande en camionnette. Livraison entre 9 h 30 et 10 h 30, sans surcoût ; la camionnette est blanche, avec un logo inventé de grossiste.
- Livraison express : si Camille manque de fournitures dans la journée, M. Ranvel peut repasser, contre 10 € de plus.
  - Commande dans le téléphone (bouton « Livraison express ») : mêmes unités et mêmes boutons + et − que la commande du soir, prix du jour, supplément de 10 € et total affichés. Les suggestions « Plus que 10 gobelets ! » et « Presque plus de citrons ! » ouvrent ce formulaire pendant ses heures.
  - Une seule par jour, de 9 h 30 à 18 h, une fois passée la livraison du matin. L'argent (caisse du moment, recette du jour comprise) est débité à la validation ; s'il ne suffit pas, la commande est refusée avec un message clair.
  - Le camion arrive environ une heure plus tard (au plus tôt deux heures après la livraison du matin, pour ne pas croiser le premier camion), par le même trajet que le matin, avec sa réplique (« Livraison express ! Ça fait 10 € de plus. ») ; les marchandises entrent dans le stock à son arrivée.
  - Le joueur paie à la commande les marchandises au prix du jour et le supplément de 10 €. Seul le supplément compte dans les coûts du jour et le point mort ; le bilan du soir l'affiche sur une ligne « Livraison express ». Les marchandises livrées entrent dans les coûts comme les autres, quand elles sont consommées ou perdues. Le parcours rapide ne s'en sert pas.
- Le primeur prévient par message sur le téléphone de Camille (prix, retards).
- Les cinq premiers jours, la commande est guidée (§ 18) ; ensuite, l'oncle Franz suggère des quantités chaque soir, que le joueur reprend ou non.

## 16. Interface

- **Tableau de bord** (haut droite), mis à jour à chaque transaction, consultable à tout moment de la journée. Replié, il montre le minimum en symboles, pour rester compact : une pièce pour le chiffre d'affaires du jour, un verre pour le nombre de verres vendus dans la journée et la moyenne de verres vendus par heure de travail, depuis l'ouverture et sans les moments où le stand est fermé (tour en skate, partie) (exemple : « 🥤 64 · 12/h »), puis un citron, un morceau de sucre, un gobelet et un glaçon, chacun suivi de sa quantité (exemple : « 🪙 86 € · 🍋 3,5 kg · 🧊 4 kg… », dessinés dans le style du jeu) ; un symbole passe en rouge quand le stock devient bas. Déplié, il montre tout le reste. recette, verres vendus, clients perdus, citrons, sucre, gobelets et glace restants, paiements carte / téléphone / espèces, pourboires, état du drone (au sol, en vol, en retour). Sur petit écran, il est replié par défaut.
- **Bouton « Business Intelligence »** : ouvre des graphes de suivi, consultables à tout moment. Chiffre d'affaires et bénéfice par jour depuis le début de l'été, évolution des stocks (citrons, sucre, gobelets, glace), et la météo de chaque jour en symbole sous l'axe des jours, pour voir l'impact du temps sur les ventes. Bâtons pour le chiffre d'affaires et le bénéfice (bénéfice négatif sous l'axe, en rouge), courbes pour les stocks ; petits repères pour les événements, les publicités et les achats d'équipement ; un toucher sur un jour affiche son détail (température, verres vendus, clients perdus, prix du verre). Le conseiller Franz commente parfois un graphe par message (« Regarde : tes meilleurs jours sont les jours de grand soleil »).
- **Coûts du jour** : marchandises, publicité, électricité du drone, frais de carte et de téléphone, casse. Les achats d'équipement sont des investissements, suivis à part.
- **Point mort** : nombre de verres à vendre au prix du jour pour couvrir les coûts du jour ; barre qui se remplit et change de couleur une fois franchie.
- **Voyant d'alerte** : manque de citrons, de sucre, de gobelets, de glace, batterie du drone.
- **Téléphone de Camille** : messagerie inventée (équivalent de WhatsApp) — primeur, conseiller, dons, commandes drone.
- **Bandeau de messages** (bas d'écran) : événements brefs (pourboire, don, retour du drone).
- **Arrivée d'un message** (oncle Franz, primeur, dons) : un bip de notification (muet si le son est coupé) et le message s'affiche quelques secondes sous le bandeau d'état en haut de l'écran (expéditeur et texte court) ; un toucher ouvre le téléphone. En même temps, Camille sort son téléphone et le regarde quelques secondes (n° 111), puis reprend son travail.
- **Bouton vue drone** : la caméra survole la digue et montre Camille au travail ; la vue se déclenche aussi seule, assez souvent. Les animations de plage (baignade, jeux, drapeaux du poste de secours, marée) se voient surtout pendant cette vue. De temps en temps, le drone s'approche du stand et filme Camille au travail en plan rapproché. Un vol automatique sur quatre (jamais les 13 et 14 juillet ni la nuit), le drone monte à 100 m à la verticale du stand : Camille et son stand, tout petits, au centre de l'image, lente rotation, puis regard relevé vers Villers, ses toits, la colline, les Vaches Noires et la mer, avant de redescendre à la vue de jeu.
- **Plan rapproché sur les actions de Camille** : quand Camille fait une action visible, on le voit la faire, et la caméra zoome sur lui quelques secondes avant de revenir à la vue du jeu. Actions concernées : écrire sur l'ardoise (nouveau prix, annonce du Jour spécial, premier prix le jour 1), recevoir la livraison, installer un nouvel équipement, accrocher une affiche, compter la caisse le soir. Le temps de jeu est suspendu pendant le zoom, qui dure 2 à 3 secondes et peut être passé d'un toucher.
- **Camille travaille sans arrêt** : il n'est jamais statique. Ses gestes suivent ce qui se passe au stand : il presse un citron à chaque verre préparé, tend le gobelet et encaisse la pièce à chaque vente, essuie la table, aligne les verres ou compte la caisse entre deux clients (n° 103, 104, 106) ; quand personne ne vient, il regarde la mer ou s'étire.
- **Repas de midi** : entre 12 h et 13 h 30, à un moment calme, Camille mange un petit sandwich ou une petite salade de pâtes (selon le jour), derrière la table, pendant quelques minutes de jeu. Il pose son repas sur la table dès qu'un client arrive, le sert, puis reprend. Certains jours, c'est la grand-mère qui le lui apporte (n° 62).
- **Changer le prix** : le prix du verre est affiché dans le bandeau d'état en haut à gauche ; un toucher sur le bandeau ouvre deux boutons + et − juste en dessous ; pas de 0,10 €, de 0,50 € à 6,00 € ; Camille réécrit le prix en plan rapproché sur l'ardoise sur pied du stand (pas de rappel du prix en bas de l'écran).
- **Textes courts** : pas de lecture à voix haute ; toutes les bulles tiennent en 2 lignes au plus et les messages de l'oncle Franz en 3 lignes, pour un lecteur de 8 ans.
- **Bandeau d'état** (haut gauche) : jour, date, température, argent.
- **Libellé de la recette** : partout (tableau de bord, bilan du soir, Business Intelligence, fin d'été), « Recette (chiffre d'affaires) », pour apprendre le mot.
- **Statut de la commande** (haut droite, sous la jauge du palier) : « Commande passée pour le jj/mm/27 » en vert, « Commande à passer avant 18 h » en orange à partir de 16 h 30, « Pas de commande pour le jj/mm/27 » en gris après 18 h.
- **Messages datés** : dans le téléphone, chaque message porte son heure, et un séparateur « Jour N · Mardi 6 juillet » marque chaque nouvelle journée.
- **Conseil de commande de l'oncle** : « Voici ma recommandation de commande : » suivi des quantités ; le bouton dit ce qui s'est passé : « Commande passée ✓ » (M. Ranvel livre demain matin) quand le panneau du soir est fermé, ou « Quantités mises dans ta commande ✓ » avec « N'oublie pas de valider ta commande avant 18 h ! » quand il est ouvert.
- **Questions de Camille** (actions suggérées) : chaque question se termine par « ? » et propose des boutons de réponse : « Oui… », une variante, « Non ». Prix trop cher : « Oui, −0,20 € », « −0,10 € », « Non » ; plus chaud que prévu : « Oui, +0,30 € », « +0,10 € », « Non » ; presque plus de citrons : « Oui, 2 kg en express », « 5 kg en express », « Ce soir », « Non » ; plus que 10 gobelets : « Oui, en express », « Ce soir », « Non » ; beaucoup de monde : « Oui, +0,20 € », « Non ». L'horloge attend la réponse.
- **Durée de lecture** : bulles, bandeaux et messages restent affichés 30 % plus longtemps que la durée de base, pour un lecteur de 8 ans (facteur unique READ_SLOW = 1,3). La césure ne rejette jamais une ponctuation double (! ? : ; ») en début de ligne et ne coupe aucun mot.
- **Gros plans en 2D** : quelques fois par jour (1 à 4, jamais deux à moins d'une heure de jeu), une vignette dessinée façon bande dessinée montre pendant 1,6 s un geste précis qui se passe à ce moment : pièce tendue, monnaie rendue, paiement par carte ou téléphone, verre rempli au pichet, glaçon, paille, première gorgée, « Tchin ! », enfant qui renverse son verre ou émerveillé, mamie qui sourit, « Trop cher ! » après un départ pour prix, parapluie s'il pleut, chaleur, glace qui coule, chien qui lape, Camille qui s'essuie le front, compte la caisse, presse un citron, pourboire qui tombe dans le bocal.
- **Drone au service** : jusqu'à deux fois par jour, quand des clients arrivent, le drone vient filmer Camille de près (environ 5 m) pendant 8 s, le temps de le voir servir.
- En portrait, invitation à tourner l'appareil.

### Journal du matin : « Les Échos du business normand »

- **Le marchand de journaux** (n° 277) : le jour 3, il passe au stand se présenter : « Un entrepreneur doit lire le journal tous les jours pour anticiper ce qui va se passer ! » ; il apportera le journal chaque matin à partir du lendemain. Du jour 4 au dernier jour, il vient dans la première demi-heure après l'ouverture (dès que le devant du stand se libère si le camion de M. Ranvel ou un autre visiteur l'occupe), tend le journal, et Camille lui offre un verre de citronnade (un geste : pas une vente). Ses répliques changent d'un jour à l'autre. Pas de visite pendant la partie d'un jour gris. Le journal reste plié sur la table jusqu'au soir.
- **La une** s'affiche en grand à la remise du journal, pendant 10 secondes allongées du facteur de lecture (13 s), l'horloge du jeu arrêtée ; un toucher la ferme plus tôt. Elle se range ensuite dans un bouton « journal » (journal plié) en haut à droite, sous le bouton « ? », qui rouvre le journal du jour à tout moment, horloge arrêtée pendant la lecture. Pas de bouton avant le jour 4. La une attend la fermeture d'un panneau, des explications du jour 1, d'un plan rapproché ou de la pause ; un vol du drone en cours est écourté. Rien pendant le parcours rapide.
- **Mise en page** d'un grand quotidien économique (nom et titre inventés) : bandeau du titre en capitales avec numéro et date, papier teinté, trois colonnes à filets fins, gros titre et chapeau, deux infographies (courbe du prix du citron, prévision en vignettes) et un grand chiffre (vacanciers).
- **Contenu tiré du jeu**, sans aucune information fausse : cours des citrons (prix du kilo pour la commande du soir, tendance, courbe des 7 derniers jours, prix du sucre, de la glace et des gobelets, conseil de stock ; hausse du lendemain annoncée), météo et plage (temps réel des trois jours à venir, affluence attendue), arrivées de touristes (nombre de vacanciers selon la saison, week-end, 14 juillet, 15 août, annonces de demain), récoltes (citrons d'Espagne et de Sicile, betteraves, cohérentes avec les prix), actualité locale (événements du jour et de demain déjà annoncés, brèves de Villers, Deauville, Houlgate), économie nationale (trois brèves simples), brève sur le stand de Camille (verres vendus et recette de la veille, réputation). Les événements surprises (voilier, hélicoptère, feu de poubelle) n'y figurent pas.
- **Unes** : plus de 300 gros titres avec chapeau. Une partie suit les données du jour (fêtes, événements annoncés, Jour spécial, record de la veille, canicule, pluie, retour du soleil, citrons chers ou bon marché, bonne ou petite journée, réputation, drone, week-end, début d'août, fin de l'été) ; les autres, d'ambiance (économie de la côte, tourisme, mer, pêche, marché, curiosités normandes), sont tirées quand aucune donnée ne domine. Aucune une ne revient deux fois dans un même été.

### Argent reçu

- Pourboires : 10 % des clients laissent de 0,20 à 1 €.
- Dons : 4 à 6 dans l'été, de 10 à 30 € chacun, des grands-parents ou de l'oncle Franz (exemple : 20 € pour la cagnotte d'achats). Chaque don est annoncé par un message.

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

- Sauvegarde automatique dans `localStorage`, une seule partie par appareil (le héros est toujours Camille) ; export et import de la partie dans un fichier, pour en garder une de côté.
- Son : bruitages générés par Web Audio (vagues, mouettes, presse-agrume, caisse, bip du TPE, hélices du drone, klaxon) ; jingle de 2 secondes au début de chaque journée ; bouton pour couper le son. Le son s'active au premier toucher (écran titre).

## 18. Début de partie et aide

1. Écran titre avec la digue en fond ; « Touche pour commencer » active le son. En petit : « D'après Citronnade, Hebdogiciel 1985 (Exelvision EXL100) », et le numéro de version (« V3.1 ») ; un citron sert d'icône dans l'onglet du navigateur ; une page de crédits (l'oncle Franz, Camille).
2. Introduction : Camille arrive en skate le 1er juillet ; les grands-parents lui remettent 50 €.
3. Les cinq premiers jours sont guidés. Assistance dégressive : jours 1-2 explications et quantités proposées ; jours 3-4 conseils ; jour 5 alertes seulement.
   - Explications du jour 1 : d'abord le but du jeu, sur une carte au milieu de l'écran, en phrases courtes pour un enfant de 8 ans : « Ton but : devenir le jeune entrepreneur qui réussit le mieux sur toute la Côte Fleurie ! Avec l'argent gagné, tu pourras investir : un plus beau stand, du matériel, de la publicité… Mais il faudra travailler dur et être rusé ! » ; ensuite une bulle pointe tour à tour chaque élément du bandeau d'état (jour et date, heure, météo de la tranche, température, argent en caisse en jaune) puis de la barre de suivi repliée (pièce = recette du jour, verre = verres vendus aujourd'hui et dans l'heure, citron, sucre, gobelets, glace ; rouge = stock bas ; ▾ = déplier le tableau de bord). Textes courts ; un toucher passe au suivant ; l'horloge est arrêtée pendant les explications. Un bouton « ? » près de la barre les rouvre à tout moment.
4. Premier bulletin commenté (par le grand-père), puis le joueur décode seul.
5. Le conseiller, l'oncle Franz depuis Paris, envoie des messages tout l'été.
6. Conseil du soir : chaque soir, après le bulletin, l'oncle Franz envoie un message de conseil pour la commande du lendemain, tout l'été. Il commente la météo annoncée (« Demain, la pression monte : il devrait faire chaud ») et suggère des quantités (« Je prendrais 4 kg de citrons et 8 kg de glace ») ; un bouton du message reporte ces quantités dans la commande, que le joueur ajuste ou non. Ses conseils sont bons mais pas parfaits : un joueur qui décode bien le bulletin fait mieux que lui.
7. Action suggérée en journée : quand une action serait utile, le jeu la suggère par une bulle de Camille ou un message. Exemples : « Il fait plus chaud que prévu : je pourrais monter mon prix ! », « Un car de touristes arrive : je presse des verres d'avance ? », « Plus que 10 gobelets ! ». Au plus une suggestion par heure de jeu ; un toucher sur la suggestion fait l'action.
8. Objectifs de fin d'été : pour que les dernières semaines gardent un but après le triporteur. Défis affichés dans le carnet : plus de 200 € de recette en un jour, 80 verres dans la journée, réputation à 90, couverture « Commerçant prometteur » (2 000 € de bénéfice), drone remboursé (V3) ; seuils **[Hypothèse]** calés par simulation : le profil expert les atteint presque toujours, un joueur appliqué au moins deux ; la jauge du palier est visible en cours de partie et le conseiller annonce chaque défi réussi.

Un seul niveau de difficulté.

Jours gris : les jours de pluie ou de froid, la vente est quasi nulle mais l'écran reste vivant, avec des animations en plus (n° 258 à 266) ; l'avance rapide reste possible.

Mini-jeu « Scrooble » : un jour gris, Camille reçoit un message des voisins de la villa d'en face (« Viens jouer au Scrooble avec nous, nous sommes en face ! ») ; s'il accepte, une petite grille s'affiche avec des lettres à placer pour former des mots. Scrooble est un nom inventé, avec son propre logo ; ni le nom ni le dessin du vrai jeu ne sont repris.
- Grille de 9 × 9 avec quelques cases bonus, 7 lettres en main ; un mot de départ est déjà posé ; on place les lettres par glisser-déposer, le jeu vérifie le mot dans un dictionnaire de mots courants adapté à un enfant de 8 ans.
- Partie courte : 5 tours contre la famille voisine, qui joue des mots simples ; on peut arrêter à tout moment.
- Le temps continue de s'écouler pendant la partie, car le jeu sert justement à passer le temps des jours gris ; pas d'argent en jeu. Récompense : les voisins deviennent des clients fidèles et viennent boire une citronnade au prochain beau jour.
- Au plus une invitation par jour gris, pas plus de trois dans l'été ; Camille peut refuser.

Mini-jeu de cartes « Les 7 familles de Villers » : même principe, un autre jour gris.
- Invitation par message de la famille de la cabine de plage voisine (« On fait une partie de 7 familles dans la cabine, tu viens ? »).
- Jeu traditionnel des 7 familles, sans marque, dessiné aux couleurs de Villers : familles Citron, Pêcheur, Primeur, Paléontologue, Maître-nageur, Glacier, Plagiste ; dans chaque famille le grand-père, la grand-mère, le père, la mère, le fils, la fille.
- Camille et trois joueurs ; on touche une carte d'un adversaire pour demander (« Dans la famille Pêcheur, je voudrais la fille »). Bonne pioche : on rejoue. Partie courte, environ 5 minutes.
- Le temps continue de s'écouler, comme pour le Scrooble ; pas d'argent en jeu ; récompense : les voisins de cabine deviennent des clients fidèles.
- Avec le Scrooble, pas plus de trois invitations dans l'été en tout, jamais deux le même jour.

Mini-jeu du morpion :
- Un jour gris, un enfant s'abrite de la pluie sous l'auvent du stand et défie Camille au morpion ; ils jouent à la craie sur l'ardoise (grille de 3 × 3, croix pour Camille, ronds pour l'enfant).
- Match en 3 manches gagnantes au plus 5 ; l'enfant joue simplement au début, puis un peu mieux s'il perd, pour qu'une manche nulle reste fréquente.
- Pas d'argent en jeu ; le stand reste ouvert, car Camille joue à son comptoir : un client qui arrive interrompt la partie. Le match fait avancer l'horloge d'environ 1 heure, plus court que le Scrooble et les 7 familles.
- Au plus une fois par jour gris ; il ne compte pas dans la limite des trois invitations. Récompense : à la fin, la famille de l'enfant achète des citronnades.

Pendant une partie (Scrooble ou 7 familles) : une partie fait avancer l'horloge de 3 heures de jeu. Camille laisse sur l'ardoise « Je reviens vite ! » ; les rares clients qui passent repartent sans faire baisser la réputation, puisque c'est un jour gris. Si une éclaircie arrive pendant la partie, un message prévient Camille, qui peut arrêter pour rouvrir le stand.

## 19. Fin de partie

- Le 31 août, un journaliste d'un magazine économique (titre inventé, équivalent de Challenges) vient récompenser Camille.
- Après la couverture : « Rejouer l'été », avec une nouvelle météo et des événements mélangés selon une nouvelle graine ; le meilleur résultat est gardé dans un tableau des records, sur l'appareil.
- L'évaluation porte sur le chiffre d'affaires, le bénéfice et la rentabilité.
  - chiffre d'affaires : ventes de l'été, pourboires et suppléments de livraison compris ;
  - bénéfice : argent final + 50 % de la valeur d'achat du matériel − 50 € de départ − dons reçus ;
  - rentabilité : bénéfice ÷ chiffre d'affaires.
- Couverture de magazine avec le portrait de Camille et un titre selon le palier atteint (« Jeune pousse de la digue », « Commerçant prometteur », « Entrepreneur de l'été », « Le roi de la citronnade normande ») . Seuils de bénéfice **[Hypothèse]**, tirés de la simulation : moins de 2 000 € « Jeune pousse de la digue » ; 2 000 à 3 700 € « Commerçant prometteur » ; 3 700 à 5 000 € « Entrepreneur de l'été » ; plus de 5 000 € « Le roi de la citronnade normande ». L'article reprend les chiffres de l'été.

### Faillite

- En cas de faillite, le jeu s'arrête et la raison est expliquée.
- Faillite : le soir, Camille n'a plus de quoi vendre le lendemain (stock insuffisant pour un verre complet : citron, sucre, gobelet ou verre) et pas assez d'argent pour le racheter.
- L'écran de faillite donne les causes principales, tirées de l'historique : stock perdu (verres non frais, citrons abîmés, glace fondue), prix trop bas ou trop élevé, publicité non rentable, investissement trop tôt. Il propose de recommencer l'été ou de reprendre la sauvegarde d'un jour précédent.

## 20. Laissé au constructeur

- Population de base : environ 9 clients potentiels par tranche de 4 heures (2,25 par heure, répartis selon l'affluence de l'heure), par temps modéré, au plus fort de la saison, avant les bonus **[Hypothèse]** (calée en V2 par simulation sur les objectifs ci-dessous) ; été équilibré : entre 35 et 60 tranches à demande importante ou exceptionnelle sur les 186 de l'été **[Hypothèse]** ; rendement du presse manuel, formules exactes de la demande et des bonus, dans le respect des ordres de grandeur ci-dessus ; une simulation d'un été complet doit vérifier que le triporteur est atteignable vers la mi-août par un joueur qui gère bien.
- Calage de la V2 (`node tools/simulate-summer.js`, 200 étés par profil) **[Hypothèse]** : population de base ci-dessus, prix du catalogue inchangés, seuils du magazine inchangés. Profil expert : triporteur au jour médian 47 (mi-août), aucune faillite, bénéfice médian environ 5 200 €, « Le roi de la citronnade normande » un été sur deux environ, tous les défis dans presque tous les étés ; joueur appliqué (suit le conseil de l'oncle Franz) : bénéfice médian environ 2 600 €, « Commerçant prometteur » ou mieux dans près de 9 étés sur 10 ; négligent environ 1 400 € ; dépensier environ 300 €, faillite dans environ 6 % des étés. Jour spécial (banderole +40 %) : en promotion sincère (prix habituel bradé de 30 %), une dizaine d'euros de plus qu'un jour comparable, une quinzaine un jour chaud ; l'expert, qui relève son prix avant la promotion, environ 80 € de plus. Le conseil de l'oncle Franz commande avec une marge de 40 % (glace 50 %), jamais moins que la moitié d'un jour doux.
- Table de correspondance bulletin → météo réelle, et générateur de météo des 62 jours, borné (été équilibré, § 8).
- Découpage du code, format de sauvegarde, dessin des sprites et décors, bruitages.
- Dictionnaire du Scrooble : liste de mots français courants, sous licence libre compatible avec un dépôt public.
- Fréquence et choix des animations de passants (annexe), dans la limite d'un rendu fluide sur téléphone.

## 21. Versions et parcours rapide

Le jeu est livré en trois versions, chacune jouable :

| Version | Contenu |
|---|---|
| V1 | Boucle de jeu complète (bulletin, commande, prix, vente, bilan), équipements (tables 1 à 5, presses, verres de luxe, caisse), paiements (TPE, téléphone), publicité, digue en 3D, environ 30 animations, ardoise, barre de suivi, conseil du soir, rappel du soir, tombée de la nuit, quelques bruitages (jingle, vagues, mouettes, caisse, bouton pour couper le son), sauvegarde, faillite, couverture du magazine et rejouer l'été, parcours rapide |
| V2 | Vue drone (bouton et survols automatiques de la digue, animations de plage vues d'en haut, plan rapproché du drone sur Camille), actions suggérées en journée, événements du calendrier et annonces de la veille, Jour spécial, jours gris et mini-jeux (Scrooble, 7 familles, morpion), Business Intelligence, défis de fin d'été, autres bruitages |
| V3 | Drone de livraison, aéronavale (Charles de Gaulle, Rafale, NH90), Patrouille de France, grands événements, catalogue complet des animations |
| V3.1 | Matériel emporté chaque soir (remorque), journal du matin « Les Échos du business normand », ventes réelles des groupes, gros plans en 2D, questions de Camille à boutons, messages datés et statut de la commande, durée de lecture +30 %, but du jeu au départ, cabines blanches, affiches lisibles, chevaux du matin, enfant du méridien, casino, villa normande et plaine de Villers redessinés |

Animations de la V1 (32), numéros du catalogue : 1, 2, 3, 4, 5, 8, 9, 15, 20, 21, 36, 39, 42, 48, 61, 62, 65, 66, 72, 73, 76, 78, 80, 81, 100, 103, 104, 106, 109, 110, 112, 256. Elles couvrent la vente et ses indices (prix, file, rupture, glace), les personnages récurrents, la livraison, l'ardoise, les signes du temps du lendemain et la tombée de la nuit.

**Parcours rapide** (dès la V1) : un bouton réservé au commanditaire, pour valider l'ensemble du jeu. Les 62 jours se jouent automatiquement, à 10 secondes par jour (environ 10 minutes pour l'été) : chaque soir, les conseils de l'oncle Franz sont appliqués comme commande ; on voit le début des animations et des événements de chaque jour, puis la bascule de date. À la fin, le bilan de l'été et la couverture du magazine s'affichent comme dans une vraie partie.

**Galerie des grosses animations** (V3) : un petit bouton rond « F » en bas à droite de l'écran de jeu demande un code (0109) sur un pavé numérique, jeu en pause ; le bon code ouvre une grille de vignettes, une par grosse animation, et en choisir une lance une partie à part, jamais sauvegardée, placée au bon jour quelques minutes de jeu avant l'animation, avec un bouton pour revenir à la galerie et un pour reprendre sa partie là où elle en était.
