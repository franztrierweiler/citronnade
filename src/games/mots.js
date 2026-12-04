// Dictionnaire du Scrooble : mots français courants, choisis pour un enfant de 8 ans.
// Liste originale rédigée pour le projet Citronnade (même licence que le dépôt).
// Les mots sont écrits avec leurs accents ; dans la grille, ils sont en majuscules sans accents.
// Les noms et les adjectifs reçoivent leur pluriel, les verbes en -er leur participe (« mangé », « mangés »).

const NOMS = `
plage sable mer vague digue mouette crabe coquille coquillage étoile phare bateau voile voilier barque port quai
jetée marée algue galet rocher dune cabine parasol serviette maillot bouée seau pelle râteau château pâté ballon
requin baleine dauphin poisson pieuvre méduse moule huître crevette homard sardine thon saumon ancre filet pêcheur
nageur baignade plongeon surf palme masque tuba soleil ombre nuage pluie orage vent tempête éclair tonnerre brume
arc ciel horizon île falaise grotte crique lagon océan rivage côte baie kayak canot pirate trésor coffre carte
boussole capitaine marin matelot mât pont hublot rame sirène écume flaque mare épave radeau plongeur bronzage
citron citronnade sucre glace glaçon verre gobelet paille carafe pichet bouteille eau jus fruit orange fraise
framboise cerise pomme poire pêche abricot prune banane ananas melon pastèque raisin kiwi mangue noisette amande
menthe sirop limonade boisson stand comptoir caisse prix pièce billet euro centime client vendeur marchand
boutique magasin marché commande stock carton sac panier ardoise pancarte enseigne recette bénéfice tirelire
cagnotte monnaie achat vente affaire publicité journal magazine affiche camion livreur triporteur parapluie
pain baguette croissant brioche gâteau tarte crêpe gaufre biscuit bonbon chocolat caramel confiture miel beurre
lait fromage yaourt oeuf jambon poulet steak frite pâte riz soupe salade tomate carotte radis chou poireau navet
oignon ail persil haricot lentille courgette aubergine poivron concombre champignon maïs patate légume viande sel
poivre huile vinaigre sauce moutarde pizza sandwich omelette dessert goûter repas déjeuner dîner sorbet crème
cacao thé café tartine purée compote flan bol glaçage cornet sucette guimauve chips galette cidre beignet
chat chien lapin souris rat oiseau poule coq canard oie cochon vache taureau veau cheval poney âne mouton chèvre
agneau loup renard ours lion tigre zèbre girafe éléphant singe gorille panda koala kangourou crocodile serpent
tortue grenouille crapaud lézard escargot limace ver abeille guêpe fourmi mouche moustique papillon coccinelle
araignée scarabée hibou chouette aigle pigeon moineau corbeau merle perroquet cygne pingouin phoque otarie
hérisson écureuil castor taupe biche cerf sanglier chameau dromadaire hippopotame lama loutre dinosaure poussin
chaton chiot hamster cochonnet canari pélican héron goéland chenille ver luciole libellule criquet cigale
tête cheveu oeil nez bouche dent langue lèvre oreille joue menton cou épaule bras main doigt ongle pouce ventre
dos jambe genou pied orteil talon coeur peau os sang front cil sourcil poignet coude cuisse mollet cheville
papa maman père mère frère soeur fils fille enfant bébé oncle tante cousin cousine papi mamie famille ami amie
copain copine voisin voisine garçon homme femme dame roi reine prince princesse fée sorcière magicien géant
lutin chevalier dragon fantôme robot clown maître maîtresse élève docteur médecin infirmière pompier policier
facteur boulanger boucher fermier jardinier cuisinier chanteur danseur artiste peintre acteur joueur gagnant
champion équipe touriste marathon coureur cycliste journaliste photographe gendarme sauveteur vacancier
maison villa chambre cuisine salon salle bain toilette porte fenêtre mur toit escalier étage cave grenier jardin
balcon terrasse garage lit table chaise fauteuil canapé armoire tiroir lampe miroir tapis rideau coussin
oreiller couverture drap placard étagère horloge réveil radio téléphone ordinateur clavier écran photo cadre
vase bougie clé serrure sonnette boîte poubelle balai éponge savon brosse peigne assiette tasse cuillère
fourchette couteau casserole poêle four frigo évier robinet douche baignoire volet cheminée couloir auvent
école classe cartable cahier livre crayon stylo gomme règle colle feutre craie tableau trousse page lettre mot
phrase histoire conte chiffre nombre calcul leçon devoir dictée récréation cour sonnerie bureau dessin peinture
musique chanson flûte piano guitare tambour violon trompette note sport jeu jouet poupée toupie bille puzzle
domino balle raquette vélo trottinette patin skate luge ski toboggan balançoire cerceau marelle manège bateau
arbre fleur rose tulipe marguerite herbe feuille branche racine tronc forêt bois pré prairie champ colline
montagne vallée rivière fleuve lac étang ruisseau source cascade pierre caillou terre boue chemin sentier route
rue ville village campagne ferme moulin tour église place parc fontaine jardinet potager pommier sapin chêne
jour nuit matin midi soir soirée journée semaine mois année an été hiver automne heure minute seconde lundi
mardi mercredi jeudi vendredi samedi dimanche juillet août anniversaire fête noël cadeau surprise matinée
robe jupe pantalon short chemise pull veste manteau blouson chapeau casquette bonnet écharpe gant chaussure botte
sandale basket chaussette ciré lunette montre bague collier bracelet ceinture poche bouton tablier pyjama
voiture camion bus car moto train avion fusée métro tram taxi tracteur ambulance hélicoptère roue moteur volant
gare ticket valise remorque garagiste
lune planète comète feu fumée bruit son voix cri rire sourire larme joie peur colère idée rêve secret question
réponse nom prénom âge taille couleur forme rond carré triangle ligne point trait cercle bord coin milieu centre
côté fin début moitié morceau bout tas pile rang file groupe partie bulle fil corde noeud papier fer or argent
cuivre plastique cuir laine coton médaille coupe trophée record palier défi score gagnant drone carnet image
dessinateur jeu partie lettre mot grille case tour tirage sac pioche pion plateau carte famille morpion croix
mystère magie aventure voyage vacances visite promenade balade course match but victoire équipe cri chant
bonjour merci pardon cadeau bisou câlin sieste repos ménage lessive rangement travail métier usine outil
marteau clou vis scie pinceau seau échelle corbeille tuyau arrosoir brouette râteau tondeuse
`;

const ADJECTIFS = `
petit petite grand grande gros grosse beau belle bon bonne joli jolie chaud chaude froid froide doux douce dur
dure mou molle long longue court courte haut haute bas basse neuf neuve vieux vieille jeune noir noire blanc
blanche rouge jaune vert verte bleu bleue rose gris grise brun brune violet violette marron clair claire foncé
foncée sucré sucrée salé salée acide amer amère frais fraîche glacé glacée mouillé mouillée sec sèche propre sale
lourd lourde léger légère rapide lent lente fort forte faible calme gentil gentille méchant méchante content
contente triste heureux heureuse drôle sage malin maligne poli polie timide fier fière riche pauvre vide plein
pleine facile difficile simple vrai vraie faux fausse premier première dernier dernière seul seule ronde
carrée large étroit étroite pointu pointue plat plate lisse rare fou folle génial géniale magique énorme
minuscule immense joyeux joyeuse doré dorée sombre brillant brillante calme tiède piquant piquante juteux
juteuse mûr mûre délicieux délicieuse curieux curieuse courageux courageuse rigolo rigolote sportif sportive
gourmand gourmande normal normale spécial spéciale nouveau nouvelle meilleur meilleure pressé pressée
fatigué fatiguée sérieux sérieuse prêt prête parfait parfaite pareil pareille ensoleillé ensoleillée nuageux
nuageuse pluvieux pluvieuse venteux venteuse gris vif vive libre utile inutile ouvert ouverte fermé fermée
`;

const VERBES_ER = `
aimer adorer jouer chanter danser sauter marcher nager plonger manger goûter presser verser couper mélanger sucrer
acheter payer compter gagner donner prêter trouver chercher cacher montrer regarder écouter parler crier appeler
demander raconter penser rêver dessiner colorier coller découper ranger laver nettoyer brosser porter apporter
tirer pousser lancer attraper rouler tourner glisser grimper tomber monter entrer rester passer arriver retourner
rentrer voyager visiter habiter travailler aider ramasser planter arroser pêcher bronzer baigner frotter souffler
siffler fermer allumer fêter inviter partager cuisiner préparer dîner déjeuner amuser rigoler pleurer gronder
féliciter remercier saluer embrasser caresser garder garer piloter voler flotter couler mouiller sécher briller
éclairer chauffer geler neiger calculer étudier copier épeler noter classer trier tracer mesurer peser
fabriquer bricoler réparer casser clouer scier décorer emballer livrer commander charger sonner frapper toucher
respirer réveiller lever coucher habiller chausser coiffer peigner gonfler éclater dégonfler patiner skier
filmer photographier téléphoner chuchoter bavarder discuter expliquer deviner gagner jongler pédaler freiner
klaxonner doubler garer camper dorer griller fêter oublier rappeler noter
compter vider essuyer balayer ranger plier repasser tricoter broder gommer effacer
imaginer inventer créer chanter fredonner siffloter danser saluer encaisser
économiser dépenser emprunter louer prêter échanger tirer piocher poser placer former épeler aligner
`;

const AUTRES = `
un une deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize vingt trente cent
mille zéro le la les des du de au aux et ou où mais donc or ni car si oui non je tu il elle on nous vous ils elles
me te se moi toi lui eux leur mon ton son ma ta sa mes tes ses notre votre nos vos ce cet cette ces qui que quoi
dont tout toute tous toutes rien chaque plus moins très trop peu assez bien mal vite tard tôt hier demain ici là
loin près dedans dehors dessus dessous devant derrière avant après pendant depuis vers chez sans avec pour par sur
sous dans entre contre comme quand comment pourquoi combien alors aussi encore déjà jamais toujours souvent
parfois soudain enfin ensuite puis bientôt beaucoup ah oh eh hop bravo merci bonjour salut adieu coucou zut ouf
être suis es est sommes êtes sont été était avoir ai as avons avez ont eu avait faire fais fait faisons font
aller vais va vont allons venir viens vient venu voir vois voit vu dire dis dit lire lis lit lu écrire écrit
boire bois boit bu prendre prend pris mettre met mis courir court couru partir part parti sortir sort sorti
dormir dort finir finit fini choisir choisit choisi grandir rougir remplir réussir applaudir obéir agir vendre
vend vendu attendre attend rendre rend rendu perdre perd perdu entendre entend répondre descendre mordre
pouvoir peux peut pu vouloir veux veut voulu savoir sais sait su devoir dois doit recevoir rit cuire cuit
croire croit cru ouvrir ouvre offrir offre offert couvrir tenir tient tenu sentir sent senti servir sert servi
vivre vit suivre suit fondre fond fondu peindre peint coudre cueillir cueille accueillir rire cours court
ri lu vu dû mi fa sol ré do si
`;

const norm = (w) => w.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const words = (s) => s.split(/\s+/).filter((w) => w).map(norm).filter((w) => /^[A-Z]{2,}$/.test(w));

const S_EU_AU = new Set(['BLEU', 'PNEU', 'LANDAU', 'SARRAU', 'EMEU']);
const S_AL = new Set(['BAL', 'CARNAVAL', 'CHACAL', 'FESTIVAL', 'RECITAL', 'REGAL', 'CHORAL']);
const AUX_AIL = new Set(['TRAVAIL', 'CORAIL', 'VITRAIL', 'EMAIL', 'BAIL', 'SOUPIRAIL', 'VANTAIL']);
const X_OU = new Set(['BIJOU', 'CAILLOU', 'CHOU', 'GENOU', 'HIBOU', 'JOUJOU', 'POU']);

/** Pluriel d'un nom ou d'un adjectif en majuscules (règles courantes et leurs exceptions) ; null s'il est invariable. */
export function plural(w) {
  if (w === 'OEIL') return 'YEUX';
  if (/[SXZ]$/.test(w)) return null;
  if (/(AU|EU)$/.test(w)) return S_EU_AU.has(w) ? w + 'S' : w + 'X';
  if (/AL$/.test(w)) return S_AL.has(w) ? w + 'S' : w.slice(0, -2) + 'AUX';
  if (/AIL$/.test(w)) return AUX_AIL.has(w) ? w.slice(0, -3) + 'AUX' : w + 'S';
  if (/OU$/.test(w)) return X_OU.has(w) ? w + 'X' : w + 'S';
  return w + 'S';
}

function build() {
  const out = new Set();
  for (const w of [...words(NOMS), ...words(ADJECTIFS)]) {
    out.add(w);
    const p = plural(w);
    if (p) out.add(p);
  }
  for (const w of words(VERBES_ER)) {
    if (!w.endsWith('ER')) continue;
    const stem = w.slice(0, -2);
    out.add(w); out.add(stem + 'E'); out.add(stem + 'ES');
  }
  for (const w of words(AUTRES)) out.add(w);
  return [...out].sort();
}

/** Tous les mots acceptés, en majuscules A à Z, triés, sans doublon. */
export const MOTS = build();
