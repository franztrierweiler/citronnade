# Animations de passants — catalogue de travail

Statut : brouillon de brainstorming, à trier. Chaque animation indique quand elle peut se déclencher et son effet sur le jeu.
Effets : **ambiance** (aucun effet chiffré), **client** (achète ou peut acheter), **réputation +/−**, **demande +/−**, **indice** (aide à lire la météo ou la demande).
Ventes réelles : chaque animation où quelqu'un commande des verres porte « vente réelle : N verres » ; la simulation (`src/sim/groups.js`) planifie la visite, sert les verres et l'animation la montre à la même minute (cahier des charges, § 9, « Visites de groupe des animations »).

## A. Clients et achats

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 1 | Un client s'approche, hésite devant la pancarte de prix, achète et repart en buvant. | toujours | client |
| 2 | Un client lit le prix, fait la grimace et repart (bulle « Trop cher ! »). | prix élevé | demande − |
| 3 | La file s'allonge ; le dernier regarde sa montre, soupire et quitte la file. | file longue, pressage lent | réputation − |
| 4 | Un client revient avec un ami (bulle « Je t'avais dit, elle est super ! »). | réputation haute | client, réputation + |
| 5 | Un client goûte, s'arrête, lève le pouce. | verre de luxe | réputation + |
| 6 | Un client paie par carte sur le TPE (bip, ticket qui sort). | TPE acheté | client |
| 7 | Une adolescente paie avec son téléphone (petit son de validation). | paiement par téléphone | client |
| 8 | Un client sans monnaie fouille ses poches et repart déçu. | pas de TPE | client perdu |
| 9 | Un client laisse un pourboire dans un bocal (pièce qui tinte). | client satisfait | recette + |
| 10 | Un groupe de cinq cyclistes s'arrête d'un coup et commande cinq verres. | week-end, chaleur | client ×5 — V3, fait (vente réelle : 5 verres (src/sim/groups.js)) |
| 11 | Un client commande « un verre sans sucre » ; Camille hausse les épaules. | aléatoire | ambiance — V3, fait ; vente réelle : 1 verre (src/sim/groups.js) |
| 12 | Une serveuse du casino voisin vient acheter un plateau de verres. | après-midi chaud | client ×6 — V3, fait (vente réelle : 6 verres (src/sim/groups.js)) |
| 13 | Un client renverse son verre, Camille lui en offre un autre. | aléatoire | stock −1, réputation + — V3, fait (animation seule : l'effet « stock −1, réputation + » n'est pas appliqué) |
| 14 | Un client photographie le stand avec son téléphone. | stand niveau 3 et plus | réputation + — V3, fait (animation seule : l'effet « réputation + » n'est pas appliqué) ; vente réelle : 1 verre (src/sim/groups.js) |
| 15 | Un touriste anglais demande « One lemonade, please! ». | juillet-août | client |
| 16 | Un client fait la queue avec son chien qui boit dans une gamelle d'eau posée par Camille. | chaleur | ambiance — V3, fait ; vente réelle : 1 verre (src/sim/groups.js) |
| 17 | Un client attiré par l'affiche montre l'affiche du doigt en arrivant. | affiches posées | client — V3, fait (vente réelle : 1 verre (src/sim/groups.js)) |
| 18 | Un client a un tract à la main et le tend à Camille. | tracts distribués | client — V3, fait (vente réelle : 1 verre (src/sim/groups.js)) |
| 19 | Un client lève les yeux vers l'avion à banderole puis se dirige vers le stand. | avion acheté | client — V3, fait (vente réelle : 1 verre (src/sim/groups.js)) |
| 20 | Un habitué arrive chaque jour à la même heure (bulle « Comme d'habitude ! »). | après 5 jours de vente | client fidèle |

## B. Familles et enfants

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 21 | Un enfant passe avec un ballon (bulle « Salut Camille ! »). | toujours | ambiance |
| 22 | Le ballon de l'enfant s'envole ; l'enfant le regarde partir au-dessus de la mer. | vent fort | indice (vent) — V3, fait |
| 23 | Une famille avec poussette s'arrête, l'enfant tire la manche du parent. | après-midi | client — V3, fait (vente réelle : 1 verre (src/sim/groups.js)) |
| 24 | Un enfant en pleurs ; le parent achète un verre et l'enfant sourit. | chaleur | client — V3, fait (vente réelle : 1 verre (src/sim/groups.js)) |
| 25 | Deux enfants font la course sur la digue en trottinette. | matin | ambiance — V3, fait |
| 26 | Un enfant fait une glissade sur sa trottinette et tombe, se relève. | aléatoire | ambiance — V3, fait |
| 27 | Une colonie de vacances passe en file indienne derrière une animatrice. | semaine, matin | client ×8 possible — V3, fait |
| 28 | Un enfant avec un seau et une pelle montre fièrement un crabe. | marée basse | ambiance, indice (marée) — V3, fait (marée et incidents) |
| 29 | Un bébé dans une poussette tend les bras vers les citrons. | aléatoire | ambiance — V3, fait |
| 30 | Un enfant du même âge propose à Camille d'échanger une carte à collectionner. | aléatoire | ambiance — V3, fait |
| 31 | Une petite fille fait des bulles de savon devant le stand. | beau temps | ambiance — V3, fait |
| 32 | Un enfant en maillot ruisselant arrive en courant de la plage. | chaleur | client — V3, fait (vente réelle : 1 verre (src/sim/groups.js)) |
| 33 | Une mère crie « Lucas, reviens ! » et court après son fils. | aléatoire | ambiance — V3, fait |
| 34 | Des jumeaux habillés pareil commandent deux verres identiques. | aléatoire | client ×2 — V3, fait (vente réelle : 2 verres (src/sim/groups.js)) |
| 35 | Un enfant compte ses pièces une à une sur la table. | prix bas | client — V3, fait (vente réelle : 1 verre (src/sim/groups.js)) |

## C. Animaux

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 36 | Un petit chien passe avec son maître, renifle la table. | toujours | ambiance |
| 37 | Un chien s'échappe, fait le tour du stand, le maître court derrière. | aléatoire | ambiance — V3, fait |
| 38 | Un goéland se pose sur la table et vole un citron. | stand sans auvent | stock −1 — V3, fait (image seule, sans effet sur la vente) |
| 39 | Des mouettes tournent au-dessus de la digue en criant. | toujours | ambiance |
| 40 | Un chat de la villa voisine dort sous la table. | matin calme | ambiance — V3, fait |
| 41 | Un grand chien mouillé s'ébroue à côté du stand. | marée haute | ambiance — V3, fait (marée et incidents) |
| 42 | Un vol de goélands se rapproche de la côte. | mauvais temps le lendemain | indice (météo) |
| 43 | Un cheval monté passe sur le sable au loin. | matin tôt | ambiance — V3, fait |
| 44 | Un papillon tourne autour des citrons. | chaleur, sans vent | ambiance — V3, fait |
| 45 | Une dame promène son perroquet sur l'épaule (bulle « Citron ! Citron ! »). | rare | ambiance — V3, fait |
| 46 | Un teckel en gilet de sauvetage suit son maître pêcheur. | aléatoire | ambiance — V3, fait |
| 47 | Une guêpe attirée par le sucre ; Camille la chasse avec un éventail. | forte chaleur | ambiance — V3, fait |

## D. Sport et loisirs

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 48 | Un joggeur passe, revient sur ses pas et achète un verre. | matin | client |
| 49 | Des cerfs-volants dans le ciel au-dessus de la plage. | vent modéré | indice (vent) — V3, fait |
| 50 | Un match de beach-volley sur le sable, le ballon atterrit sur la digue. | après-midi, week-end | ambiance — V3, fait |
| 51 | Un groupe de marche nordique avec bâtons passe en cadence. | matin | client ×3 possible — V3, fait |
| 52 | Un véliplanchiste file sur la mer. | vent soutenu | indice (vent) — V3, fait |
| 53 | Un paddle passe lentement près du bord. | mer belle | indice (mer) — V3, fait |
| 54 | Un skateur fait une figure ; Camille applaudit. | aléatoire | ambiance — V3, fait |
| 55 | Un pêcheur à pied rentre avec son épuisette pleine. | marée basse | ambiance, indice (marée) — V3, fait (marée et incidents) |
| 56 | Un vendeur de chichis passe avec sa caisse en criant « Chichis, beignets ! ». | après-midi | demande − (concurrent) — V3, fait (image seule, sans effet sur la vente) |
| 57 | Un club de rollers descend la digue en file. | week-end | ambiance — V3, fait |
| 58 | Une course de sacs d'enfants organisée par le club de plage. | août | ambiance — V3, fait |
| 59 | Un peintre installe son chevalet et peint la mer. | beau temps | ambiance — V3, fait |
| 60 | Un photographe de mariage fait poser les mariés devant les cabines. | samedi | client ×2 — V3, fait (image seule, sans effet sur la vente) |

## E. Personnages récurrents

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 61 | Le grand-père passe voir Camille et goûte (bulle « Pas mal, mon grand ! »). | 1er juillet, puis de temps en temps | ambiance |
| 62 | La grand-mère apporte un goûter et vérifie que Camille a mis sa casquette. | chaleur | ambiance |
| 63 | Le maître-nageur du poste de secours achète un verre pendant sa pause. | après-midi | client |
| 64 | Le facteur à vélo fait un signe de la main. | matin, semaine | ambiance |
| 65 | Le boulanger de Villers passe et offre un croissant à Camille (bulle « Pour bien commencer la journée ! »). | matin, de temps en temps | ambiance |
| 66 | Un vieux pêcheur commente le ciel (bulle « Ciel pommelé, femme fardée… »). | soir | indice (météo) |
| 67 | Le policier municipal vérifie le stand et repart satisfait. | stand niveau 2 et plus | ambiance |
| 68 | Un concurrent installe un stand de glaces plus loin pour la journée. — V3, fait : chariot de glaces à parasol sur la promenade, de 9 h 30 à 19 h. | chaleur, rare | demande − |
| 69 | Un camarade de classe de Camille passe en vacances (bulle « T'es là tout l'été ? »). | aléatoire | client |
| 70 | Un journaliste du journal local interviewe Camille. | réputation très haute | réputation +, demande + les jours suivants |
| 71 | L'oncle Franz passe un jour d'août, achète un verre et laisse un gros pourboire. — V3, fait : visite au stand, pourboire dans le bocal (ambiance : recette inchangée). | une fois en août | recette + |
| 72 | Le primeur de Villers, M. Ranvel, livre la commande vers 9 h avec son camion à tôle ondulée, qui ressemble à un Citroën Type H (sans logo de marque). Le jour 1, il n'y a rien à livrer : il vient à pied, sans camion, se présenter et raconter son métier. | chaque matin | ambiance |

## F. Météo et heure du jour

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 73 | Les passants ouvrent leurs parapluies et courent se mettre à l'abri. | début de pluie | demande nulle |
| 74 | Les parasols se ferment un à un sur la plage. | vent qui forcit | indice (vent) — V3, fait |
| 75 | Une casquette s'envole, son propriétaire court après. | rafales | ambiance — V3, fait |
| 76 | Des gens s'éventent avec un chapeau, la file s'allonge. | plus de 32 °C | demande + |
| 77 | La brume de mer cache les bateaux le matin, puis se lève. | matin humide | indice (météo) — V3, fait |
| 78 | Les cabines de plage s'ouvrent une à une le matin. | ouverture | ambiance |
| 79 | La marée monte et les serviettes reculent vers la digue. | marée haute | ambiance |
| 80 | Coucher de soleil : les promeneurs s'arrêtent face à la mer. | soir | ambiance |
| 81 | Les lampadaires s'allument un à un. | soir | ambiance |
| 82 | Arc-en-ciel au-dessus de la mer après l'averse, les passants reviennent. | fin de pluie | demande reprend — V3, fait |
| 212 | Tout au début de la journée, un joggeur passe sur la digue encore vide, salue Camille d'un signe de tête et continue sa course. | chaque matin, à l'ouverture | ambiance — V3, fait |
| 213 | Un matin, c'est tout un groupe de joggeurs qui passe à l'ouverture, en rang, au rythme d'un coach qui compte les foulées ; deux d'entre eux reviennent plus tard acheter une citronnade. | un matin dans l'été | client ×2 en fin de matinée — V3, fait (events-beach.js) ; vente réelle : 2 verres (les deux joggeurs revenus) (src/sim/groups.js) |

## G. Événements rares et gags

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 83 | Un mime s'installe à côté et imite Camille qui presse ses citrons. | rare | demande + — V3, fait |
| 84 | Un touriste se photographie à cheval sur la ligne du méridien de Greenwich, sur la digue. | aléatoire | ambiance — V3, fait |
| 85 | Un passant déguisé en dinosaure (clin d'œil au Paléospace) distribue des prospectus. | rare | ambiance — V3, fait |
| 86 | Un voilier tire un bord très près de la plage, l'équipage fait coucou. | mer belle | ambiance |
| 87 | Une fanfare passe sur la digue. | 14 juillet, 15 août | demande + — V3, fait le 14 juillet (14 h, début de La Marseillaise ; demande du jour déjà comptée par le calendrier) ; 15 août : pas encore |
| 88 | Un bateau des sauveteurs passe à toute allure. | mer agitée | indice (mer) — V3, fait |
| 89 | Un passant trébuche sur le skate de Camille. | jour 1 | ambiance — V3, fait |
| 90 | Une pluie de confettis lors d'un mariage sur la digue. | samedi | ambiance — V3, fait |
| 91 | Le petit chien du n° 36 revient seul et attend devant le stand ; Camille lui donne de l'eau. | rare | ambiance — V3, fait |
| 92 | Un client célèbre en lunettes noires (incognito) achète un verre et signe un autographe. — V3, fait : autographe posé sur la table. | rare | réputation ++ ; vente réelle : 1 verre (puis la file du n° 141) (src/sim/groups.js) |
| 93 | Un orage éclate au loin sur Le Havre, les gens regardent l'horizon. | orage annoncé | indice (météo) — V3, fait |
| 94 | Un cerf-volant se prend dans l'auvent ; Camille le décroche. | vent, auvent | ambiance — V3, fait |
| 101 | La Patrouille de France passe au-dessus de la plage en formation, fumées bleu-blanc-rouge ; tout le monde lève la tête. | 14 juillet, après-midi | demande + pendant le passage — V3, fait (trois passages et deux cœurs de 13 h à 16 h 30, 8 Alpha Jet arrivés de la mer ; touristes qui photographient, photo plein écran 2 s ; « Vive l’armée ! » ; ventes inchangées) |
| 204 | Un hélicoptère de la gendarmerie arrive au-dessus de la mer pour secourir un véliplanchiste en difficulté ; treuillage, toute la digue regarde puis applaudit. | vent fort, rare | ambiance, demande + pendant l'événement (badauds) — V3, fait (marée et incidents) |

## H. Vues spéciales

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 95 | **Vue drone** : la caméra s'élève et survole la digue ; Camille presse ses citrons, la file se forme, les cabines et la plage défilent. | assez souvent, de lui-même ; à tout moment par un petit bouton à l'écran | ambiance |
| 96 | Vue drone de nuit le 14 juillet : feu d'artifice vu d'en haut, le triporteur éclairé. | 14 juillet | ambiance — V3, fait (vue depuis le large ; le stand reste ouvert jusqu'à 23 h le 14 juillet, pendant les flambeaux et le feu) |
| 97 | Gros plan sur les mains de Camille qui pressent un citron (jus qui gicle). | changement de presse-agrume | ambiance |
| 98 | Le drone de livraison décolle de la table, survole les serviettes et dépose un verre. Animation à soigner (voir ci-dessous). | drone acheté | client premium — V3, fait |
| 99 | Vue depuis la mer : le stand de Camille au milieu de la digue, l'auvent qui ressort. | stand niveau 4 et plus | ambiance — V3, fait |
| 100 | Fin de journée : la caméra recule, Camille plie le stand et rentre en skate (casque et sac au dos). Un jour où il est venu à pied (n° 273), il reprend son skate sous le bras et repart à pied par l'allée, parapluie ouvert s'il pleut encore. | chaque soir | ambiance |
| 202 | Plan rapproché du drone : le drone quitte le survol, s'approche du stand et filme Camille au travail (cadre de caméra, voyant « REC »). | de temps en temps, pendant la vue drone | ambiance |

## Drone de livraison — séquence détaillée (à soigner) — V3, fait (`src/render/delivery-drone.js`)

Proposition de découpage, à valider :

1. Commande : le téléphone posé sur la table vibre, une épingle de géolocalisation clignote sur une serviette de la plage.
2. Préparation : Camille remplit un verre avec couvercle et l'accroche dans la pince sous le drone.
3. Décollage : les hélices démarrent (flou de rotation, petit nuage de sable sur la table), le drone s'élève de sa base en tanguant légèrement.
4. Vol : le drone passe au-dessus de la balustrade et des cabines ; son ombre glisse sur le sable ; il penche dans le sens du vent, plus fort quand le vent forcit.
5. Approche : le drone ralentit au-dessus de l'épingle, descend, le verre pend au bout d'un fil.
6. Livraison : le client tend la main, prend le verre, fait coucou au drone ; petit son de validation du paiement par téléphone.
7. Retour : le drone remonte, revient vers la table et se pose sur sa base ; un voyant de batterie passe au vert.
8. Gags possibles : un goéland suit le drone ; un enfant court sous le drone en criant ; par vent fort, le drone refuse de décoller (voyant rouge).


---

# Deuxième série : 100 animations supplémentaires (102 à 201)

## I. Camille au travail

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 102 | Camille presse un citron, le jus lui gicle sur le nez ; Camille rit. | pressage | ambiance — V3, fait |
| 103 | Camille essuie la table avec un chiffon entre deux clients. | file vide | ambiance |
| 104 | Camille compte la caisse, les pièces s'empilent en petites tours. | fin de tranche | ambiance |
| 105 | Camille goûte sa citronnade, grimace, rajoute du sucre. | premier verre du jour | ambiance — V3, fait |
| 106 | Camille aligne les verres en pyramide sur la table. | ouverture | ambiance |
| 107 | Camille bâille, s'étire, puis se remet au travail. | creux d'après-midi | ambiance — V3, fait |
| 108 | Camille met sa casquette à l'envers et s'éponge le front. | plus de 30 °C | ambiance — V3, fait |
| 109 | Camille vide la glace dans la glacière, une vapeur froide monte. | livraison de glace | ambiance |
| 110 | Camille écrit le prix du jour à la craie sur une ardoise ; plan rapproché : on voit sa main tracer les chiffres, puis il recule pour vérifier. | changement de prix | indice (prix) |
| 111 | Camille consulte son téléphone, une bulle de messagerie apparaît. | message reçu | ambiance |
| 112 | Camille secoue le pichet vide, l'air embêté. | rupture de stock | alerte |
| 113 | Camille fait tourner la manivelle du presse-agrume à toute vitesse. | presse à manivelle | ambiance |
| 114 | Camille tire le levier du presse à colonne, d'un geste fier. | presse à colonne | ambiance |
| 115 | Le presse électrique ronronne ; une petite lumière verte s'allume. | presse électrique | ambiance |
| 116 | Camille range les sacs sous la table et resserre le filet de citrons. | tables basiques, matin | ambiance — V3, fait |
| 117 | Camille plie soigneusement la nappe à carreaux le soir. | très belle table, soir | ambiance — V3, fait |
| 118 | Camille fait sonner la cloche du stand pour attirer les passants. | file vide, très belle table | demande + — V3, fait (animation seule : l'effet « demande + » n'est pas appliqué) |
| 119 | Camille klaxonne « pouet-pouet » au guidon du triporteur. | triporteur | demande + — V3, fait (animation seule : l'effet « demande + » n'est pas appliqué) |
| 120 | Camille pédale avec le triporteur jusqu'à sa place le matin. | triporteur, ouverture | ambiance |
| 121 | Camille met un verre de côté pour son grand-père. | jour de visite du grand-père | ambiance — V3, fait |
| 273 | Arrivée de Camille, chaque matin à 9 h, stand plié. Beau temps : il arrive en skate par la gauche, casque sur la tête et sac au dos, pose skate et casque devant le bout de la table, contourne la table d'un pas pressé, puis déplie le stand (table, chaise, ardoise, verres) et ouvre vers 9 h 25. Pluie à 9 h : il arrive à pied par l'allée derrière le stand, en ciré bleu et bottes jaunes, parapluie ouvert, le skate sous le bras ; il pose le skate derrière la table, ferme son parapluie et déplie le stand. M. Ranvel (n° 72) arrive pour parler à Camille une fois le stand déplié ; le jour 1, il vient à pied à l'ouverture. | chaque matin (skate, ou à pied s'il pleut à 9 h) | stand fermé pendant l'arrivée : les passants arrivés attendent l'ouverture (servis dans les 10 minutes, sinon ils repartent sans compter comme perdus), sans perte de réputation |

## J. Clients et commerce

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 122 | Une cliente demande une paille ; Camille en sort une rayée. | verres de luxe | réputation + — V3, fait (animation seule : l'effet « réputation + » n'est pas appliqué) ; vente réelle : 1 verre (src/sim/groups.js) |
| 123 | Un client lâche une pièce qui roule jusqu'au garde-corps. | aléatoire | ambiance — V3, fait ; vente réelle : 1 verre (src/sim/groups.js) |
| 124 | Une famille de six commande « une pour chacun ! ». | week-end | client ×6 — V3, fait (vente réelle : 6 verres (src/sim/groups.js)) |
| 125 | Un adolescent filme Camille pour ses réseaux sociaux, pouce levé. | réputation haute | demande + le lendemain — V3, fait (animation seule : l'effet « demande + le lendemain » n'est pas appliqué) |
| 126 | Un client allemand compte ses pièces en allemand (« eins, zwei… »). | août | client — V3, fait (vente réelle : 1 verre, prix du jour dit par Camille (src/sim/groups.js)) |
| 127 | Une Néerlandaise à vélo s'arrête et béquille son vélo d'un coup de pied. | août | client — V3, fait (vente réelle : 1 verre (src/sim/groups.js)) |
| 128 | Un client tend un billet de 50 € ; Camille fouille pour rendre la monnaie. | pas de TPE | ambiance — V3, fait ; vente réelle : 1 verre (src/sim/groups.js) |
| 129 | Un livreur à vélo commande « deux à emporter » pour ses collègues. | midi | client ×2 — V3, fait (vente réelle : 2 verres (src/sim/groups.js)) |
| 130 | Un client trouve la citronnade trop acide et le dit fort. | sucre insuffisant | réputation − — V3, fait (animation seule : l'effet « réputation − » n'est pas appliqué) ; vente réelle : 1 verre (src/sim/groups.js) |
| 131 | Un client revient rendre son verre de luxe. | verres de luxe | ambiance — V3, fait |
| 132 | Une mamie paie avec des pièces de 10 centimes, une par une. | aléatoire | ambiance — V3, fait ; vente réelle : 1 verre (src/sim/groups.js) |
| 133 | Un client demande « c'est fait maison ? » ; Camille montre le presse-agrume. | aléatoire | réputation + — V3, fait (animation seule : l'effet « réputation + » n'est pas appliqué) ; vente réelle : 1 verre (src/sim/groups.js) |
| 134 | Un groupe de scouts se cotise pour un pichet. | semaine | client (grande commande) — V3, fait (vente réelle : pichet de 8 à 10 verres servis en quelques minutes (« On s'est cotisés pour en boire plein ! ») (src/sim/groups.js)) |
| 135 | Un client repart à cause du prix, puis revient, assoiffé. | prix élevé, forte chaleur | client — V3, fait (vente réelle : 1 verre au retour (src/sim/groups.js)) |
| 136 | Une commande par drone tombe pendant que la file attend ; tout le monde regarde le drone partir. | drone acheté | ambiance — V3, fait |
| 137 | Le terminal affiche « Refusé » ; le client paie en pièces. | TPE | ambiance — V3, fait ; vente réelle : 1 verre (src/sim/groups.js) |
| 138 | Un client sans casquette demande s'il peut rester à l'ombre de l'auvent. | plus de 30 °C, auvent | client — V3, fait (vente réelle : 1 verre (src/sim/groups.js)) |
| 139 | Une cliente laisse un mot gentil sur une serviette en papier. | réputation haute | ambiance — V3, fait ; vente réelle : 1 verre (src/sim/groups.js) |
| 140 | Un client commande « la même chose que lui » en montrant un autre client. | file longue | client — V3, fait (animation seule : l'effet « client » n'est pas appliqué) |
| 141 | Une file se forme d'un coup après le passage d'une célébrité locale. | rare | demande ++ — V3, fait (animation seule : l'effet « demande ++ » n'est pas appliqué) ; vente réelle : 6 verres, 25 minutes après la vedette (src/sim/groups.js) |

## K. Plage et mer

Les animations de plage se voient surtout pendant la vue drone, quand la caméra survole le sable (décidé).

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 142 | Le tracteur cribleur nettoie le sable tôt le matin. | chaque matin dès 9 h, au pas (environ 2 h 20) | ambiance — V3, fait |
| 143 | Le maître-nageur hisse le drapeau vert sur le poste de secours. | mer belle | indice (mer) — V3, fait (déjà animé : drapeaux, baigneurs) |
| 144 | Le drapeau passe à l'orange, les baigneurs sortent de l'eau. | vent qui forcit | indice (météo) — V3, fait (déjà animé : drapeaux, baigneurs) |
| 145 | Drapeau rouge : baignade interdite, la plage se vide. | mer agitée | demande − — V3, fait (déjà animé : drapeaux, baigneurs) |
| 146 | Un concours de châteaux de sable, avec un jury en chapeaux. | août, week-end | demande + — V3, fait (ambiance pure, sans effet sur la demande) |
| 147 | Un phoque montre la tête au large ; tout le monde le montre du doigt. | rare | ambiance — V3, fait |
| 148 | Des méduses échouées ; un enfant les observe avec un bâton. | après un coup de vent | ambiance — V3, fait |
| 149 | Un kitesurfeur fait un saut spectaculaire. | vent soutenu | indice (vent) — V3, fait |
| 150 | Un char à voile file sur le sable à marée basse. | marée basse, vent | indice (marée) — V3, fait (marée et incidents) |
| 151 | Un club de natation en bonnets rouges entre dans l'eau en courant. | matin | ambiance — V3, fait |
| 152 | Une famille creuse un trou géant ; la marée le remplit. | marée montante | indice (marée) |
| 153 | Un ferry passe à l'horizon vers Le Havre. | aléatoire | ambiance — V3, fait |
| 154 | Un bateau de pêche rentre, suivi par des goélands. | fin de matinée | ambiance — V3, fait |
| 155 | Des enfants font voler un cerf-volant géant en forme de poisson. | vent modéré | ambiance — V3, fait |
| 156 | Un photographe immortalise le coucher de soleil sur son trépied. | soir | ambiance — V3, fait |
| 157 | Un nageur sort de l'eau en grelottant et court acheter un verre. | beau temps | client — V3, fait ; vente réelle : 1 verre (src/sim/groups.js) |
| 158 | La plage se couvre de parasols en quelques minutes. | grosse chaleur | demande + — V3, fait (ambiance pure, sans effet sur la demande) |
| 159 | Une bouée canard s'envole et roule sur le sable. | rafales | indice (vent) — V3, fait |
| 160 | Un chien rapporte un bâton dans les vagues. | matin | ambiance — V3, fait |
| 161 | Une famille ouvre sa cabine et sort chaises et glacière. | matin | ambiance — V3, fait |
| 215 | Le plagiste installe une dizaine de parasols alignés sur une petite zone de location, les ouvre un à un et dispose les transats. | chaque matin, sauf pluie | ambiance ; visible en vue drone — V3, fait |
| 216 | Une personne passe le sable au détecteur de métaux, casque sur les oreilles ; parfois elle s'arrête, creuse et brandit une pièce ou une capsule. | matin tôt ou soir, marée basse | ambiance ; visible en vue drone — V3, fait (marée et incidents) |
| 217 | À marée basse le matin, des pêcheurs marchent loin sur l'estran pour relever leurs filets fixes posés au sol, et reviennent avec des seaux de poissons et de crevettes. | matin, si la marée est basse | ambiance ; visible en vue drone — V3, fait (marée et incidents) |
| 218 | À marée basse, de petites rivières serpentent sur le sable mouillé vers la mer, avec des flaques qui reflètent le ciel ; des enfants y pataugent. | marée basse | décor ; visible en vue drone — V3, fait (marée et incidents) |
| 219 | Un matin, un voilier est échoué sur la plage ; la police installe un périmètre et ferme une partie de la plage pendant l'intervention, qui dure ; les curieux s'attroupent sur la digue. À la marée montante, un tracteur tire le voilier et le remet à l'eau, sous les applaudissements. | un matin dans l'été (événement rare, sur une journée) | demande + (curieux) pendant l'intervention ; plage partiellement fermée ; visible en vue drone — V3, fait (marée et incidents) |
| 220 | Un matin, la police ferme la plage. Un hélicoptère de l'armée française arrive (il doit ressembler fidèlement à un NH90 : modèle 3D d'après photos, rotor et souffle animés), se met en vol stationnaire, et des commandos descendent le long d'une corde pour un exercice sur la plage ; puis ils remontent et l'hélicoptère repart. Toute la digue regarde. | un matin dans l'été (rare) ; annoncé la veille par un arrêté de la mairie affiché sur la digue et par la radio | plage fermée pendant l'exercice ; demande + (curieux) ; visible en vue drone — V3, fait (`src/render/navy.js`) |
| 221 | Le porte-avions Charles de Gaulle reste visible au loin pendant deux jours. Un Rafale est catapulté, décolle, fait un virage au niveau du Havre et passe à basse altitude au-dessus de la plage dans un grand bruit. Un petit garçon dit « Regardez, c'est un Rafale, ça fait du bruit ! » ; un autre répond « Le porte-avions et le Rafale viennent de Toulon, c'est là où j'habite ». (Porte-avions et Rafale à modéliser fidèlement d'après photos.) | un jour dans l'été (rare) | ambiance, demande + (curieux) |
| 222 | La veille du passage du Rafale (n° 221), un marchand de journaux passe sur la digue en criant : « L'aéronavale s'entraîne en Normandie, beau spectacle en vue depuis la plage de Villers ! » ; des passants achètent le journal et lèvent les yeux vers la mer. | la veille de l'événement n° 221 | indice : annonce l'événement du lendemain, pour commander davantage avant 18 h — V3, fait (`src/render/navy.js`) |
| 247 | Pendant les deux jours où le porte-avions est au large, plusieurs Rafale reviennent apponter : on les voit au loin descendre en ligne vers le pont, crosse sortie, puis disparaître sur le navire ; les curieux suivent avec des jumelles. | J37 et J38, plusieurs fois par jour | ambiance ; demande + (curieux) — V3, fait (`src/render/navy.js`) |

## L. Villers-sur-Mer et ses repères

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 162 | Un chercheur de fossiles revient des Vaches Noires avec une ammonite. | marée basse | ambiance |
| 163 | Une sortie géologique guidée part vers les falaises, en file. | matin | client ×3 possible — V3, fait |
| 164 | Un enfant montre une dent de crocodile fossile trouvée au pied des falaises jurassiques. | rare | ambiance — V3, fait |
| 165 | Jour de marché : des passants reviennent avec des paniers pleins. | jour de marché | demande + — V3, fait (ambiance pure, sans effet sur la demande) |
| 166 | La fanfare municipale répète au kiosque. | fin d'après-midi | ambiance — V3, fait |
| 167 | Un cinéma en plein air s'installe sur la plage. | août, soir, beau temps | vente du soir possible — V3, fait |
| 168 | Les enfants du club de plage défilent avec leurs bracelets. | matin | ambiance — V3, fait |
| 169 | Un cortège de mariage passe derrière la digue en klaxonnant. | samedi | ambiance — V3, fait |
| 170 | Une course à pied sur la digue ; les coureurs arrivent assoiffés. | un dimanche matin | demande ++ — V3, fait (events-beach.js) |
| 171 | Une braderie s'installe derrière la promenade. — V3, fait : étals le long du muret, pour être vus depuis le stand. | un week-end d'août | demande + |
| 172 | Le petit circuit de karts pour enfants vrombit à côté. | après-midi | ambiance |
| 173 | Un concert au casino : la musique arrive jusqu'au stand. | soir | ambiance |
| 174 | Les drapeaux du front de mer claquent, tous tendus dans le même sens. | vent fort | indice (vent) — V3, fait (déjà animé : drapeaux, baigneurs) |
| 175 | Un groupe de touristes pose devant le panneau « Villers-sur-Mer ». | aléatoire | ambiance — V3, fait |
| 176 | Sur la ligne du méridien, un enfant saute d'un hémisphère à l'autre. | aléatoire | ambiance — V3, fait |
| 177 | Un passant explique que Villers est sur le méridien 0° ; son ami ne le croit pas. | aléatoire | ambiance — V3, fait |
| 178 | Les villas Belle Époque s'éclairent fenêtre par fenêtre. | soir | ambiance |
| 179 | Un jardinier municipal arrose les jardinières fleuries. | matin | ambiance — V3, fait |
| 180 | La balayeuse de la ville passe ; Camille soulève ses sacs pour la laisser passer. | 8 h | ambiance — V3, fait |
| 181 | Le 15 août, une procession dépose des fleurs sur la mer. — V3, fait : procession jusqu'au muret, un bateau dépose une couronne, fleurs sur l'eau ; vol du drone. | 15 août | demande + |
| 214 | Le club de vacances pour enfants « Dickey » installe des trampolines sur la plage pendant plusieurs jours : enfants qui sautent, cris de joie, parents qui attendent sur la digue. — V3, fait : trois trampolines, enfants absents sous la pluie ; vol du drone le premier jour. | plusieurs jours consécutifs en juillet-août ; annoncé la veille par une affiche du club | demande + (familles) pendant ces jours ; bien visible en vue drone |

## M. Événements, météo, gags

| N° | Animation | Quand | Effet |
|---|---|---|---|
| 182 | La Patrouille de France fait un second passage, en dessinant un cœur de fumée. | 14 juillet | demande + — V3, fait (cœur et flèche ; ventes inchangées) |
| 183 | Averse soudaine : tout le monde se réfugie sous l'auvent de Camille. | averse courte, auvent | réputation + — V3, fait |
| 184 | Un coup de vent emporte des gobelets de la table ; Camille court après. | rafales | stock −1 à −3 — V3, fait |
| 185 | Un brouillard épais tombe ; seules des silhouettes passent. | brume | demande − — V3, fait |
| 186 | Un orage éclate ; Camille rentre le stand en catastrophe. | orage | fermeture anticipée — V3, fait |
| 187 | Le thermomètre de la pharmacie affiche 34 °C. | plus de 32 °C | indice (température) — V3, fait |
| 188 | Une montgolfière publicitaire passe lentement dans le ciel. | rare | ambiance — V3, fait |
| 189 | La camionnette de colis (logo inventé) livre une grosse boîte : le nouvel équipement. | achat d'équipement | ambiance — V3, fait |
| 190 | Camille déballe le nouveau presse-agrume, les yeux brillants. | achat d'un presse | ambiance — V3, fait |
| 191 | Le drone se pose de travers sur sa base, puis se redresse tout seul. | drone | ambiance — V3, fait |
| 192 | Un goéland poursuit le drone de livraison. | drone en vol | ambiance — V3, fait |
| 193 | Le drone refuse de décoller, voyant rouge : trop de vent. | vent fort | livraisons arrêtées — V3, fait |
| 194 | La batterie du drone clignote ; il rentre à sa base. | 10 livraisons sans batterie d'appoint | alerte — V3, fait |
| 195 | Le primeur arrive en retard et s'excuse d'un coup de klaxon. | jour de retard | stock en retard — V3, fait |
| 196 | Le primeur offre un citron « tout tordu » en cadeau. | aléatoire | ambiance — V3, fait |
| 197 | Les grands-parents passent avec un pique-nique et une enveloppe. | don | argent + |
| 198 | L'oncle Franz envoie un message depuis Paris, avec un cœur en forme de citron. | don ou conseil | ambiance |
| 199 | Des clients fidèles brandissent une pancarte « Bravo Camille ! ». | réputation maximale | réputation + — V3, fait |
| 200 | Le journaliste du magazine économique (titre inventé) photographie Camille. — V3, fait : journaliste de Cap Éco et son photographe, flashs. | 31 août | fin de partie |
| 201 | Dernier soir : Camille regarde la mer, le stand plié à côté, et sourit. — V3, fait : après le pliage du stand, Camille va au muret et regarde la mer. | 31 août, soir | fin de partie |
| 203 | Vue depuis le cockpit d'un avion de la Patrouille de France : la plage de Villers défile ; à la radio, le pilote dit « C'est le petit garçon qui vend des citronnades ! » et l'ailier salue militairement tout en pilotant. | 14 juillet, pendant le passage | ambiance |
| 205 | Un feu de poubelle se déclare sur la digue ; fumée noire, les passants s'écartent, les pompiers arrivent sirène hurlante, éteignent le feu et repartent. | rare | demande − pendant l'incident, puis normale — V3, fait (marée et incidents) |
| 206 | Les Alpha Jet arrivent de face depuis la mer, puis passent au-dessus de la digue ; vue depuis Camille, de dos, qui lève la main au front pour saluer la patrouille (« Bravo la patrouille ! »). | 14 juillet | ambiance — V3, fait en partie (arrivée de face vue depuis la digue, réplique de Camille ; Camille de dos qui salue : pas encore) |
| 207 | Grève du train Paris – Deauville : la radio l'annonce la veille ; le lendemain, un passant dit « Pas de train ce matin, mes cousins de Paris ne viendront pas ! » ; la digue est un peu moins fréquentée. | un jour dans l'été | demande − (faible) — V3, fait |
| 208 | Le train Deauville – Villers est en panne : une famille arrive avec ses sacs de plage, un peu énervée (« On a pris le bus depuis Deauville ! »). | un jour dans l'été | demande − (très faible) — V3, fait |
| 209 | Le primeur ne peut pas livrer : un autre livreur arrive en camionnette blanche, descend les cagettes (« Je remplace le primeur aujourd'hui ! »). | jour sans primeur | livraison de dépannage |
| 210 | Un rappeur s'installe sur la plage avec un gros radiocassette et met la musique à fond ; les vacanciers se plaignent, la police municipale arrive et l'emmène. — V3, fait : sur la plage près de l'escalier ; le policier descend et l'emmène. | rare, après-midi | demande − pendant le bruit, puis normale |
| 211 | Une camionnette rouge et jaune du cirque Ringer passe dans la rue derrière la promenade, haut-parleur sur le toit : « Ce soir, sous le chapiteau, le cirque Ringer ! » ; des enfants courent derrière. — V3, fait : sur la promenade derrière le stand (la rue n'est pas dans le champ), une fois par jour. | quelques jours en août | ambiance |


## N. Indices de la veille

Ces animations se produisent la veille, avant 18 h, pour que Camille puisse en tenir compte dans sa commande.

| N° | Animation (la veille) | Ce qu'elle annonce pour le lendemain | Effet le lendemain |
|---|---|---|---|
| 223 | Le vendredi soir, des camping-cars et des voitures chargées de vélos arrivent dans la rue derrière la promenade. | Week-end de grands départs, plage pleine | demande + — V3, fait : la veille et plage pleine le jour même (events-beach.js) |
| 224 | Des affiches d'un tournoi de beach-volley sont collées sur les lampadaires de la digue. | Tournoi sur la plage, joueurs et spectateurs | demande ++ l'après-midi — V3, fait : affiche collée la veille, tournoi le jour même (events-beach.js) |
| 225 | Le maître-nageur dit à Camille : « Demain, drapeau rouge, ça va souffler. » | Vent fort, baignade interdite | demande − — V3, fait |
| 226 | Le soir, les goélands se posent en masse sur la plage. | Mauvais temps qui arrive | demande − |
| 227 | Coucher de soleil rouge dans un ciel dégagé. | Belle journée chaude | demande + — V3, fait |
| 228 | Message du primeur sur le téléphone : « Les citrons vont augmenter demain. » | Prix du primeur en hausse | commander davantage ce soir |
| 229 | Message du primeur : « Demain, livraison en retard. » | Pas de citrons avant midi | garder du stock de la veille |
| 230 | Le camion du marché s'installe derrière la promenade en fin de journée. | Jour de marché, beaucoup de passage | demande + le matin — V3, fait |
| 231 | Un car de colonie de vacances arrive à l'hôtel voisin. | Groupe d'enfants le lendemain | client ×10 en fin de matinée — V3, fait : arrivée la veille, jeux et dix verres le jour même (events-beach.js) ; vente réelle : 10 verres (src/sim/groups.js) |
| 232 | Les employés de la mairie montent une scène près du casino. — V3, fait : scène montée le matin au bout de la promenade, concert de 19 h à 21 h. | Concert gratuit le lendemain soir | demande ++ en soirée |
| 233 | La radio annonce une canicule pour le lendemain. | Plus de 32 °C | demande ++, glace à prévoir — V3, fait |
| 234 | L'oncle Franz écrit depuis Paris : « Il paraît qu'il y a un marathon demain sur la digue. » | Coureurs assoiffés le matin | demande ++ le matin — V3, fait : coureurs du n° 170 (events-beach.js) ; vente réelle : 1 verre (le coureur au stand) (src/sim/groups.js) |
| 235 | Le panneau des horaires de marée annonce une grande marée. | Estran découvert très loin, beaucoup de pêcheurs à pied | demande + tôt le matin — V3, fait (marée et incidents) |


## O. Grands événements supplémentaires

Chacun est annoncé la veille (dernière colonne), sauf mention contraire.

| N° | Animation | Quand | Effet | Annonce la veille |
|---|---|---|---|---|
| 236 | Régates devant la plage : voiliers colorés, bouées, bateau du comité ; les spectateurs se massent sur la digue. | un jour de vent modéré | demande + (spectateurs) | affiche du club nautique — V3, fait (events-beach.js) |
| 237 | Festival de cerfs-volants : le ciel se remplit de cerfs-volants géants (poisson, dragon, pieuvre). Reporté s'il n'y a pas de vent. | un samedi | demande ++ | affiches sur la digue — V3, fait ; sans vent, deux cerfs-volants au ras du sable (events-beach.js) |
| 238 | Concours de pêche en surfcasting : une rangée de cannes plantées dans le sable, pesée des poissons à midi. | un matin | demande + tôt le matin | radio — V3, fait ; pesée en haut de l'escalier de la plage (events-beach.js) |
| 239 | Rallye de voitures anciennes dans la rue derrière la promenade (dont des camions à tôle ondulée comme celui du primeur, sans logos de marque) ; klaxons et applaudissements. — V3, fait : défilé de sept voitures sur la promenade, derrière le stand (la rue n'est pas dans le champ) ; vol du drone. | un samedi | demande + | journal local |
| 240 | Tournage d'un film sur la digue : caméras, clap, figurants ; une partie de la promenade est fermée une heure. — V3, fait : barrières le long du muret, prises « Action ! » puis « Coupez ! ». | un jour de beau temps | demande + (curieux), mais promenade partiellement fermée pendant une heure | arrêté de la mairie affiché |
| 241 | Visite du maire sur la digue : il goûte la citronnade de Camille et le félicite devant les passants. — V3, fait : passants qui applaudissent. | un jour, si la réputation est bonne | réputation + | journal local ; vente réelle : 1 verre (src/sim/groups.js) |
| 242 | Nettoyage citoyen de la plage : des bénévoles avec gants et sacs ramassent les déchets ; ils viennent ensuite se désaltérer. — V3, fait : le matin sur la plage, puis les bénévoles viennent au stand. | un matin | demande + en fin de matinée | affiche de l'association ; vente réelle : 6 verres (bénévoles) (src/sim/groups.js) |
| 243 | Coupure d'électricité dans le quartier du casino en soirée : lampadaires éteints, casino dans le noir. | un soir | demande − en soirée (sauf triporteur, qui a sa batterie) | affichette de coupure programmée |
| 244 | Marée exceptionnelle : la mer monte jusqu'au pied de la digue, les cabines ont les pieds dans l'eau, la plage disparaît à marée haute. | un jour de grand coefficient | demande − à marée haute, + à marée basse (pêcheurs à pied) | panneau des horaires de marée — V3, fait (marée et incidents) |
| 245 | Course cycliste : les coureurs passent en peloton dans la rue derrière la promenade, voiture suiveuse et motos. | un dimanche | demande + au passage | journal local — V3, fait ; peloton vu du drone, spectateurs sur la promenade (events-beach.js) |
| 246 | Un journaliste de la presse locale photographie le stand de Camille et prend quelques notes pour un reportage ; le lendemain, un passant montre le journal avec la photo (« C'est toi dans le journal ! ») ; un enfant tire la main de sa mère : « Regarde, c'est le petit garçon qu'on a vu dans le journal ! ». — V3, fait : flash ; le lendemain, un passant montre le journal, un enfant reconnaît Camille. | un jour, si la réputation est bonne | réputation + ; demande + les deux jours suivants (l'article sert d'annonce) | (l'article paraît le lendemain) |
| 248 | Un parachutiste saute d'un petit avion au-dessus de la mer, ouvre une voile tricolore, tourne au-dessus de la plage et se pose en douceur sur le sable, sous les applaudissements ; il plie sa voile et salue la foule. | un après-midi de beau temps sans vent fort | demande + (curieux) ; visible depuis la digue et en vue drone | affiche du club de parachutisme sur la digue — V3, fait (marée et incidents) |
| 249 | Un matin, un groupe de chevaux galope sur la plage à marée basse, montés par des cavaliers d'un haras voisin ; sable et éclaboussures dans les flaques, les promeneurs s'arrêtent pour regarder. | un matin tôt, marée basse | ambiance ; bien visible depuis la digue et en vue drone | aucune — V3, fait (marée et incidents) |
| 250 | Un nageur fait signe qu'il est en difficulté ; les sauveteurs du poste de secours arrivent en buggy sur la plage, sifflet à la bouche, se jettent à l'eau avec une bouée tube, ramènent la personne sur le sable et l'enveloppent dans une couverture ; la digue applaudit. | un jour de mer agitée (rare, sans annonce) | ambiance ; demande + (curieux) pendant le sauvetage ; visible depuis la digue et en vue drone | — |
| 251 | Coups de vent réguliers : une rafale fait claquer les drapeaux et l'auvent, soulève le sable, fait voler un chapeau ou une serviette, retourne un parasol ; les passants se tiennent. | plusieurs fois par jour quand le vent est de force 3 ou plus | ambiance ; indice (vent) |
| 252 | Des oiseaux picorent autour du stand : moineaux qui sautillent sous la table pour les miettes, pigeons qui se dandinent sur la promenade, goélands qui guettent un oubli ; ils s'envolent quand un passant approche. | régulier, toute la journée | ambiance |
| 253 | Un agent municipal en tenue de travail passe avec son chariot et vide les poubelles de la digue une à une, change les sacs et salue Camille. | chaque matin, et en fin d'après-midi les jours d'affluence | ambiance |
| 254 | Une paléontologue guide un petit groupe sur la digue et montre les Vaches Noires au loin : elle raconte les falaises du Jurassique, les ammonites et les crocodiles marins ; les enfants l'écoutent, puis viennent boire une citronnade. | un matin, une fois par semaine | ambiance ; client ×4 après l'explication | affiche de la sortie guidée |
| 255 | 4 juillet, fête nationale américaine : grand concours de châteaux de sable, très prisé ; le drapeau américain est hissé à côté du drapeau français sur le mât de la digue ; familles et touristes américains, jury en chapeaux de paille, remise des prix. Le concours se voit sur la plage depuis la digue : parcelles délimitées par des cordes, châteaux qui grandissent au fil de la journée (tours, remparts, sculptures), seaux et pelles, petits drapeaux plantés au sommet ; en vue drone, on voit tous les châteaux d'en haut. | dimanche 4 juillet (J4, date fixe) | demande ++ ; plus de touristes étrangers (anglophones) ce jour-là | affiches du concours sur la digue — V3, fait (events-beach.js) |
| 256 | Le premier matin, un policier municipal s'arrête devant le stand : il rappelle gentiment à Camille qu'un commerçant doit afficher ses prix. En début d'après-midi, le maire vient sur la digue, offre à Camille une ardoise et une craie, l'encourage, et Camille y écrit son premier prix (plan rapproché). Ensuite, l'ardoise reste accrochée au stand et affiche le prix du jour (n° 110 à chaque changement). | J1 (date fixe) : policier vers 10 h, maire vers 14 h | avant l'ardoise, des clients demandent « C'est combien ? » et le service est plus lent ; réputation + à la visite du maire | — |
| 257 | Jour spécial : la veille au soir, Camille écrit à la craie « Demain : Jour spécial, −30 % ! » sur l'ardoise, vu en plan rapproché, et des passants s'arrêtent pour la lire. Le jour même, une banderole jaune « Jour spécial ! » flotte sur le stand, l'ardoise affiche le prix barré et le prix bradé ; une petite file se forme, des passants s'arrêtent pour lire l'ardoise et appellent leurs amis. | le jour choisi par le joueur (au plus un par semaine) | demande + ; réputation + | — |
| 258 | Promeneurs en ciré et en bottes de pluie sur la digue ; un enfant saute à pieds joints dans chaque flaque. | jour gris ou de pluie | ambiance |
| 259 | Les fenêtres des villas s'allument une à une en pleine journée ; on devine les silhouettes à l'intérieur. | jour gris ou de pluie | ambiance |
| 260 | Derrière une grande fenêtre de villa, une famille joue au Scrooble (lettres en bois sur une grille, logo inventé) ; quelqu'un lève les bras après un beau mot. | jour gris | ambiance |
| 261 | Deux joueurs d'échecs sous l'auvent d'une cabine de plage ou dans le bow-window d'une villa ; un passant s'arrête pour regarder la partie. | jour gris | ambiance |
| 262 | Dans une villa, des enfants jouent à un jeu de plateau avec des billets, des petites maisons et des dés (inventé, sans marque) ; l'un d'eux compte ses billets fièrement. | jour gris | ambiance |
| 263 | Camille, à l'abri de son auvent ou d'un parapluie, fait ses comptes dans son carnet, ou lit une bande dessinée en attendant l'éclaircie ; un rare client passe en courant. | jour de pluie | ambiance ; vente quasi nulle |
| 264 | Invitation des voisins d'en face : Camille reçoit un message, traverse la promenade sous la pluie avec un parapluie et entre dans la villa ; on le voit ensuite derrière la fenêtre, attablé avec la famille autour du Scrooble. Après la partie, il revient au stand. | jour gris, au plus trois fois dans l'été | mini-jeu Scrooble ; clients fidèles au prochain beau jour |
| 265 | Invitation de la cabine voisine : Camille court sous la pluie jusqu'à la cabine de plage, où une famille l'attend assise sur des tabourets autour d'une petite table pliante ; on le voit jouer aux 7 familles par la porte ouverte de la cabine, puis il revient au stand. | jour gris, invitations limitées avec le n° 264 | mini-jeu de cartes ; clients fidèles au prochain beau jour |
| 266 | Un enfant en ciré se réfugie sous l'auvent ; Camille efface l'ardoise et y trace une grille de morpion ; ils jouent à la craie, croix contre ronds ; le gagnant lève les bras, puis Camille réécrit son prix. | jour gris, au plus une fois par jour | mini-jeu du morpion ; la famille de l'enfant achète à la fin |
| 267 | Dickey, la mascotte du club de vacances pour enfants, vient saluer Camille : grand costume en peluche d'un goéland jovial (personnage inventé, bonnet de bain rayé bleu et blanc, grosses lunettes de plongée sur le front, maillot rayé au nom du club), démarche dodelinante ; il fait un grand signe, tape dans la main de Camille, pose pour une photo avec des enfants, puis repart vers les trampolines suivi d'une petite troupe. — V3, fait. | un matin pendant les trampolines du club (J33 – J36), une seule fois | demande + (enfants et parents qui suivent la mascotte) ; réputation + ; vente réelle : 5 verres (Dickey et ses copains) (src/sim/groups.js) |
| 268 | Les motards : un groupe de 4 à 6 motards arrive sur la digue dans un bruit de moteurs (motos arrondies sans marque, blousons et casques à visière) ; ils garent leurs motos en rang sur la promenade, viennent au stand et demandent des bières. Camille répond qu'il ne vend que de la citronnade ; ils repartent en râlant gentiment (« Pas de bière ? Bon, on va ailleurs… ») et s'en vont en motos. Variante : l'un d'eux achète quand même une citronnade. | un ou deux beaux jours de l'été, l'après-midi, au plus une fois par semaine | ambiance (ventes inchangées) ; vente réelle : 1 verre, un jour de motards sur deux (le dernier motard) (src/sim/groups.js) |
| 270 | Au bout est de la digue, une voiture arrive par la rue avec une remorque et un petit bateau à moteur (sans marque), passe la cale, puis recule tout doucement sur la cale de mise à l'eau ; le propriétaire descend, détache le bateau, qui glisse sur son chariot de plage ; la voiture remonte la cale sans le bateau et repart ; le propriétaire pousse le bateau jusqu'à l'eau, monte à bord, le fait tourner et s'éloigne au large. Variante le soir (sortie de l'eau) : le bateau rentre du large, on le pousse jusqu'au pied de la cale, la voiture recule, le bateau est hissé sur la remorque et repart avec elle. Visible au loin à droite de la vue de jeu, et en vue drone. | une à deux fois par beau jour (ni pluie ni jour gris), mer calme ou peu agitée seulement ; mise à l'eau entre 9 h 20 et 15 h, sortie de l'eau le soir avant la nuit | ambiance (ventes inchangées) |
| 271 | Le tracteur garé sur la promenade à côté de la cale (rouge, sans marque) descend sur la plage : il ratisse le sable sec en traînant un râteau, ou va au bord de l'eau tirer un bateau de pêche qui rentre du large et le laisse sur le sable au-dessus de la laisse de mer (le pêcheur repart à pied le long de la plage) ; puis il remonte la cale et reprend sa place. | de temps en temps (environ un jour sur quatre), jamais sous la pluie ; ratissage en fin de journée, après 17 h ; bateau de pêche par mer calme ou peu agitée, quand la cale est libre | ambiance |
| 272 | Partie de pétanque sur le petit terrain en sable clair du terre-plein, à l'est de la cale : deux à quatre retraités (parfois une famille avec un enfant) arrivent par la promenade, lancent le cochonnet puis les boules (bras levé, boule en cloche, tir qui chasse une boule), vont voir le point, ramassent et rejouent dans l'autre sens ; quelques bulles courtes (« Elle est devant ! », « Tu tires ou tu pointes ? »). Hors partie, quelques boules restent sur le terrain. | l'après-midi des jours sans pluie (14 h – 20 h), souvent | ambiance |
| 274 | Une petite fille en robe d'été, parfois accompagnée d'un parent qui attend un peu plus loin dans l'allée, vient au stand avec un petit bouquet acheté au marché et le tend à Camille (« C'est pour toi ! », « Elles sentent bon ! »…). Camille remercie (« Merci, elles sont belles ! »…) et pose le bouquet dans un gobelet sur la table, où il reste jusqu'à ce qu'il plie le stand le soir. Générateur à part : ventes et autres animations inchangées à graine égale. | une à trois fois dans l'été, un beau jour (sans pluie, pas gris, au moins 24 °C l'après-midi), jamais deux fois la même semaine, entre 10 h et 17 h | ambiance | — |
| 275 | Les chevaux du matin : une reprise du centre équestre longe la plage sur le sable mouillé, 3 à 6 chevaux en file (bai, alezan, gris, noir, parfois une liste ou des balzanes), cavaliers casqués, la monitrice en tête en gilet jaune ; au pas, parfois un temps au trot en se rapprochant de l'eau (cavaliers au trot enlevé) ; ils viennent de l'est et sortent du champ à gauche, côté mer du tracteur cribleur (n° 142) ; quelques bruits de sabots quand ils passent au plus près. Visibles aussi en vue drone. | le matin des jours sans pluie (déjà sur la plage à 9 h, partis au plus tard à 10 h 30), environ trois beaux matins sur cinq, moins les jours gris ; jamais à marée haute (sable mouillé couvert) ni le matin du club de natation (n° 151) | ambiance — V3, fait (horses.js) |
| 276 | Un petit enfant arrive du méridien et demande à Camille : « C'est quoi, la ligne par terre ? » Camille : « C'est le méridien de Greenwich ! » puis « Il passe aussi sous mon lit ! » | de temps en temps (environ un jour sec sur dix), visite du stand | ambiance — V3, fait (catalog-beach.js) |
| 277 | Le marchand de journaux (casquette, sacoche, pile de journaux) : le jour 3, il se présente au stand (« Un entrepreneur doit lire le journal tous les jours… », « … pour anticiper ce qui va se passer ! ») ; ensuite, chaque matin, il apporte « Les Échos du business normand » (« Le journal du jour, offert ! ») et Camille lui offre un verre de citronnade (« Merci ! Une citronnade pour vous ! ») ; répliques variées d'un jour à l'autre ; le journal reste plié sur la table jusqu'au soir ; la une s'affiche à la remise (CDC § 16). — V3, fait (newspaper.js). | jour 3 (présentation), puis chaque matin à partir du jour 4, dans la première demi-heure après l'ouverture ; pas pendant un mini-jeu | ambiance (le verre offert n'est pas une vente) |
| 279 | Gros plans en 2D : de temps en temps, une grande vignette dessinée façon bande dessinée cadre pendant 1,6 s un geste précis qui se passe à ce moment dans la scène, puis retour à la vue de jeu (un toucher la ferme, l'horloge continue) : la main qui tend la pièce, la monnaie rendue dans la paume, la carte ou le téléphone sur le terminal (« BIP ! »), le verre qui se remplit au pichet, le glaçon qui tombe (« PLOUF ! »), la paille qu'on plante, la première gorgée (« Mmm ! », yeux fermés, joues roses), deux verres qui trinquent, l'enfant qui renverse son verre ou qui s'émerveille, la mamie ou le papi qui sourit, le client qui trouve ça trop cher et range sa pièce, le parapluie qui s'ouvre, la goutte de sueur et l'éventail, la glace qui coule sur la main, le chien qui lape sa gamelle, Camille qui s'essuie le front, compte sa caisse ou presse un citron, le pourboire qui tombe dans le bocal ; couleurs du client de la scène, fond de la digue, pluie, soir orangé. — V3, fait (closeups.js) | 2 à 4 fois par jour selon l'affluence (dès le jour 2), jamais deux à moins d'une heure, ni la nuit, ni pendant une fermeture, un vol du drone, un panneau, la pause, un mini-jeu ; sur un achat, un départ pour prix, un pourboire ou un pressage de la chronologie | ambiance (ventes inchangées) |
| 281 | Le 13 juillet vers midi, répétition de la Patrouille de France : 8 Alpha Jet passent bas devant la plage, fumées bleu-blanc-rouge ; séquence cockpit en 2D plein cadre, horloge arrêtée : le leader « On voit Camille, le vendeur de citronnade. », un équipier fait le salut militaire « Respect à ce petit. », « C’est un exemple pour tous. » ; Camille : « Ils s’entraînent pour demain ! ». — V3, fait (paf13.js) | jour 13, si le 14 juillet est au programme ; minute hors des visites de groupe | ambiance (ventes inchangées) |
| 283 | Le 14 juillet, six Rafale passent côte à côte (ligne de front), sans fumée : vers 10 h (deux garçons : « On dirait que c’est l’armée de l’air ! » ; « Oui, c’est la fête nationale. » ; « Cet après-midi, il y a la Patrouille de France ! »), puis trois fois hors des passages de la Patrouille. — V3, fait (bastille.js) | jour 14 | ambiance |
| 284 | Équipe de télévision (chaîne inventée « Canal Mouette ») : le 13 après la répétition, camion régie à parabole, techniciens qui déchargent des caisses, deux caméras sur trépied face à la mer, câbles ; puis interview de Camille au bout de la table (« Que pensez-vous de la venue de la Patrouille de France ? » ; « C’est exceptionnel que la Patrouille de France vienne à Villers ! ») avec gros plan 2D ; caméras en place jusqu’au soir du 14, un caméraman filme pendant les passages. — V3, fait (tv13.js) | jours 13 et 14 | ambiance |
| 285 | Le 14 juillet, peu après les Rafale de 10 h, trois avions de transport A400M (gris, quatre hélices qui tournent) survolent lentement la mer devant la plage, grondement sourd. — V3, fait (bastille.js, a400m-art.js) | jour 14 | ambiance |
| 286 | Le 14 juillet à 9 h, mini reportage sur un petit téléviseur en vignette : journaliste au micro devant la digue, bandeau « EN DIRECT – VILLERS-SUR-MER » ; « Événement ici à Villers : la Patrouille de France survolera la ville pour le 14 juillet. » puis « Et l’armée de l’air survolera la mer avec des Rafale et des avions de transport de troupes. » (bulles successives). — V3, fait (tv13.js) | jour 14 | ambiance |
| 287 | Pendant les quatre jours du porte-avions Charles de Gaulle, des patrouilles de 2 à 4 Rafale arrivent du large, passent bas au-dessus de la plage en échelon dans un grand bruit, puis dégagent vers le large, plusieurs fois par jour, de l'est ou de l'ouest ; un enfant aux jumelles : « Regarde, encore des Rafale ! » ; des passants aux jumelles au parapet, tournés vers la mer : « On voit le Charles de Gaulle avec des jumelles ! ». Un vol du drone suit une patrouille les jours sans catapultage. — V3, fait (navy.js) | 4 à 5 passages par jour pendant les 4 jours du porte-avions | événement (demande ×2, promeneurs ×3 : events.js) |
| 288 | Tour de France le 5 juillet : spectateurs massés sur les trottoirs de l’avenue du front de mer et au bord de la digue avec drapeaux (français, jaunes, à pois, normands) ; caravane publicitaire vers 11 h 30 (chars 3D aux marques inventées, objets géants sur le toit, klaxons, casquettes et bonbons lancés) ; peloton vers 13 h : motos de la gendarmerie, voiture rouge de la direction de course, moto de la télévision, maillot jaune en tête, une quarantaine de coureurs, voitures d'équipe avec vélos sur le toit, voiture-balai, hélicoptère de la télévision au-dessus de la rue ; « Allez, allez ! », « Le maillot jaune ! », Camille : « Le Tour de France devant mon stand ! ». Journaliste de Teurgoule TV : « Des vues exceptionnelles en drone pour le média Teurgoule TV ! » juste avant la caravane et le peloton, puis le drone décolle et suit la course le long de l’avenue. — V3, fait (tdf.js, tdf-art.js) | jour 5 (date fixe), annoncé la veille | événement (demande ×8, même par temps frais, promeneurs ×15 : events.js) |
| 289 | 4 juillet, fête de l'Indépendance : un groupe de touristes américains (casquettes étoilées, petits drapeaux, appareils photo) vient au stand : « Happy Fourth of July! », « Six lemonades, please! », Camille : « Happy Independence Day ! Six citronnades ! », « Merci beaucoup, young man! » ; drapeaux américains à côté des drapeaux français sur les deux réverbères. — V3, fait (events-beach.js) | jour 4 (date fixe), pas un jour gris | vente de groupe de six verres (groups.js), demande ×1,1 |
| 290 | Jour du Tour de France : Camille est un peu dépassé mais il tient le coup : il s'essuie le front entre deux verres (geste « brow »), « Ouf, quelle foule ! », « Je n'ai plus que deux mains ! », « Courage, Camille, tu tiens le coup ! », le soir « Quelle journée… mais j'ai tenu ! » ; un gros plan de Camille essoufflé (« Pfiou ! », « Je tiens le coup ! »). — V3, fait (tdf.js, camille.js, closeups.js) | jour 5 | ambiance (ventes inchangées) |
| 291 | Le 14 juillet vers 11 h, entre deux passages des Rafale, quatre hélicoptères NH90 gris (Marine) en échelon longent lentement la plage de droite à gauche, bas au-dessus de la mer, rotors qui tournent, battement des pales ; un enfant au parapet : « Quatre hélicoptères ! », puis un adulte : « Des NH90 : ils volent bas, on les voit bien. ». — V3, fait (bastille.js, modèle navy-art.js repeint) | jour 14 | ambiance |
