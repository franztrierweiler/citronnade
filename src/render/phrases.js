// Répliques des clients, rangées par situation (cdc/repliques.md § 2 à 5, enrichies).
// Données pures, sans dépendance : lues par la scène (bulles) et par la simulation (remarques du bilan).
// Chaque réplique tient en deux lignes de 42 caractères au plus (bubbleLines, scene.js).

export const PHRASES = {
  // demander le prix (jour 1, avant l'ardoise)
  ask: [
    'C\'est combien ?', 'Combien, le verre ?', 'Ça coûte combien ?', 'Elle est à combien, ta citronnade ?',
    'Bonjour ! C\'est combien, un verre ?', 'Combien je te dois pour un verre ?', 'Tu la vends combien ?',
    'Il n\'y a pas de prix ? C\'est combien ?', 'Un verre, ça fait combien ?', 'Quel est le prix, s\'il te plaît ?',
    'Dis, c\'est combien la citronnade ?', 'Je n\'ai pas vu le prix… Combien ?', 'Combien pour deux verres ?',
    'C\'est cher, ou pas cher ?', 'Tu fais quel prix, jeune homme ?', 'J\'ai mes pièces. Ça fait combien ?',
    'Combien de sous pour un verre ?', 'Tu as oublié d\'écrire le prix !', 'Et c\'est combien, tout ça ?',
    'On paye combien, mon grand ?', 'Un verre coûte combien, monsieur ?', 'Je cherche le prix… C\'est combien ?',
    'Ça vaut combien, un grand verre ?', 'Le prix, c\'est un secret ?', 'Combien ? J\'ai juste une pièce.',
    'Elle coûte combien, ta limonade ?',
  ],
  // commander un verre (poli, pressé, enfant, grand-parent…)
  order: [
    'Une citronnade, s\'il te plaît !', 'Un verre, s\'il te plaît.', 'Bonjour ! Une citronnade, merci.',
    'J\'en voudrais une, s\'il te plaît.', 'Une bien fraîche, s\'il te plaît !', 'Un verre, vite, j\'ai soif !',
    'Je veux une citronnade !', 'Une petite citronnade pour moi.', 'Bonjour jeune homme, un verre !',
    'Mets-m\'en une, mon grand.', 'Un verre, et que ça saute !', 'J\'ai couru jusqu\'ici ! Un verre !',
    'Une citronnade pour la mamie !', 'Une pour moi, s\'il vous plaît.', 'Il m\'en faut une, tout de suite !',
    'Allez, je me laisse tenter !', 'Un verre pour la route.', 'Ça sent bon ! J\'en prends une.',
    'Une citronnade, la plus jaune !', 'Bonjour ! Je peux avoir un verre ?', 'Maman a dit oui ! Une citronnade !',
    'Pour moi, ce sera une citronnade.', 'Une, s\'il te plaît, avec le sourire !', 'J\'ai gardé mes sous pour ça ! Un verre !',
    'Un verre, comme hier !', 'Une citronnade bien froide, merci !', 'Je prends un verre, j\'ai la gorge sèche.',
    'Une pour le papi, s\'il te plaît.', 'Je meurs de soif ! Une, vite !',
  ],
  // commander deux verres
  order2: [
    'Deux citronnades, s\'il te plaît !', 'Deux verres, un pour chacun.', 'Une pour moi, une pour ma sœur.',
    'Deux, s\'il te plaît, on a soif !', 'Deux verres pour les amoureux !', 'Une pour mon papa et une pour moi !',
    'Deux bien fraîches, merci !', 'On en prend deux, jeune homme.', 'Deux citronnades pour la plage !',
    'Deux verres, on ne partage pas !', 'Une pour Mamie, une pour moi.', 'Deux, on a couru tout le long !',
  ],
  // trop cher
  price: [
    'Trop cher !', 'C\'est trop cher pour moi.', 'Oh là là, c\'est cher !', 'À ce prix-là, je bois de l\'eau !',
    'Hum… un peu cher, quand même.', 'Je n\'ai pas assez de sous.', 'Trop cher pour un petit verre !',
    'Tu exagères un peu, non ?', 'Ma tirelire dit non !', 'C\'est le prix d\'une glace, ça !',
    'Je reviendrai quand ce sera moins cher.', 'Cher ! Je vais réfléchir.', 'Aïe, mon porte-monnaie a peur !',
    'C\'est hors de prix !', 'Ah non, c\'est trop pour moi.', 'Il est en or, ton citron ?',
    'Bon… une autre fois, peut-être.', 'Pour ce prix, il faudrait deux verres !', 'Trop cher pour mon argent de poche.',
    'Je préfère garder mes pièces.', 'Houlà, ce prix me donne chaud !', 'Mamie dit que c\'est trop cher.',
    'Ça fait beaucoup, pour une citronnade.', 'Moins cher, et je reviens !', 'C\'est cher, quand même…',
    'Avec ce prix, j\'ai moins soif !',
  ],
  // tiède (plus de glace)
  lukewarm: [
    'Elle est tiède…', 'Elle n\'est pas très fraîche.', 'Brr… non, elle est chaude !', 'Il manque des glaçons !',
    'Pas assez froide, dommage.', 'Une citronnade tiède, bof…', 'Elle a pris le soleil, on dirait.',
    'Tu n\'as plus de glace ?', 'Elle est presque chaude !', 'J\'aime quand c\'est bien glacé…',
    'Hum, tiède comme mon bain !', 'Avec un glaçon, ce serait mieux.', 'Elle est bonne, mais pas froide.',
    'Pas fraîche du tout, aujourd\'hui.', 'Oh, elle est tiédasse !', 'Il fait chaud, et elle aussi !',
    'Un peu de glace, la prochaine fois ?', 'Elle ne rafraîchit pas beaucoup.', 'Je la voulais plus froide.',
    'Tiède… comme l\'eau de la mer !', 'Où sont passés les glaçons ?', 'Moins bonne quand elle n\'est pas froide.',
  ],
  // attente trop longue
  wait: [
    'J\'ai attendu longtemps !', 'J\'ai assez attendu, je m\'en vais !', 'C\'est long, trop long !',
    'Je n\'ai pas toute la journée !', 'Tant pis, j\'abandonne.', 'Ça n\'avance pas, cette file !',
    'Mes amis m\'attendent, j\'y vais.', 'Ouh là, quelle queue !', 'Je reviendrai plus tard…',
    'À force d\'attendre, j\'ai encore plus soif !', 'Ma glace va fondre, je pars !', 'On attend depuis des heures !',
    'Trop de monde, je passe mon tour.', 'Je ne vais pas attendre tout l\'après-midi.', 'J\'ai mal aux pieds, j\'abandonne.',
    'Ma serviette m\'attend sur la plage.', 'Je reviendrai quand il y aura moins de monde.', 'Pfff, c\'est long !',
    'Le bus part, je ne peux plus attendre.', 'Il faudrait presser plus vite !',
    'J\'aurais eu le temps de faire un château de sable !', 'Je m\'endors dans cette file !',
    'Ça fait dix minutes que j\'attends !', 'Les citrons poussent moins vite que ça !',
  ],
  // plus de verres ni de stock
  stock: [
    'Plus de verres ?', 'Plus rien ? Oh non !', 'Il n\'y en a plus ? Dommage !', 'Déjà tout vendu ?',
    'Zut, j\'arrive trop tard !', 'Ton pichet est vide !', 'Plus de citronnade ? Snif !', 'Tu n\'as plus de citrons ?',
    'J\'aurais dû venir plus tôt !', 'Rien du tout ? Même pas un fond ?', 'Tout le monde a tout bu !',
    'Je reviendrai demain, alors.', 'Pas de chance, c\'est fini !', 'Plus une goutte ?',
    'Il faut prévoir plus de citrons !', 'Oh, la table est vide !', 'Tu as tout vendu ? Bravo… mais zut !',
    'C\'est fini pour aujourd\'hui ?', 'Mon fils voulait goûter… tant pis.', 'Plus de gobelets ? Dommage !',
    'Tout est parti ? Quel succès !', 'Demain, garde-m\'en un, d\'accord ?',
  ],
  // compliments : fraîche, bon goût, joli stand, gentil vendeur
  fresh: [
    'Bien fraîche !', 'Ah, qu\'elle est fraîche !', 'Glacée, comme j\'aime !', 'Ça rafraîchit, merci !',
    'Fraîche comme la mer !', 'Brr, bien froide, parfait !', 'Avec des glaçons, c\'est le top !',
    'Ça fait du bien, avec ce soleil !', 'Délicieusement fraîche !', 'La plus fraîche de la digue !',
    'Mmm, toute froide !', 'Ça me donne des frissons, super !',
  ],
  taste: [
    'Mmm, délicieux !', 'Elle est trop bonne !', 'Juste assez sucrée !', 'Le meilleur citron de la côte !',
    'Comme celle de ma grand-mère !', 'Un vrai goût de citron !', 'Elle pique un peu, j\'adore !',
    'Tu as une recette secrète ?', 'J\'en reprendrais bien une !', 'Miam ! C\'est fait maison ?',
    'Elle est super bonne, bravo !', 'Ça, c\'est de la citronnade !',
  ],
  stand: [
    'Super stand !', 'Quel beau stand !', 'Il est joli, ton stand !', 'C\'est toi qui as tout installé ?',
    'On dirait une vraie boutique !', 'Bravo pour la décoration !', 'Le plus beau stand de Villers !',
    'Ta table est très chic !', 'Il brille, ton stand !', 'Quelle jolie boutique !',
  ],
  seller: [
    'Merci, jeune homme, tu es poli !', 'Quel gentil vendeur !', 'Tu es courageux, mon grand !',
    'Bravo, tu travailles bien !', 'Un vendeur avec le sourire !', 'Tu feras un grand commerçant !',
    'Tu es très sérieux, bravo !', 'Ton service est rapide, merci !', 'Quel garçon aimable !',
    'Tu travailles tout l\'été ?', 'Ce gamin est un sacré homme d\'affaires !',
  ],
  // remarques d'ambiance : chaleur, vent, nuages
  hot: [
    'Quelle chaleur !', 'Il fait chaud, hein ?', 'Ouf, ce soleil tape fort !', 'On cuit, sur cette digue !',
    'Il fait au moins mille degrés !', 'Vivement l\'ombre !', 'Le sable brûle les pieds !',
    'Même les mouettes ont chaud !', 'Enfin de l\'ombre !', 'Il fait un temps magnifique !',
  ],
  wind: [
    'Quel vent, aujourd\'hui !', 'Attention, ton gobelet s\'envole !', 'Mon chapeau ! Il veut partir !',
    'Ça souffle, sur la plage !', 'Idéal pour les cerfs-volants !', 'Le vent m\'a décoiffé !',
    'Tiens bien ta pancarte !', 'Brr, ce vent frais…',
  ],
  cloud: [
    'Pas beaucoup de soleil, hein ?', 'Les nuages cachent le soleil.', 'Il va pleuvoir, tu crois ?',
    'Un peu gris, aujourd\'hui…', 'Le soleil joue à cache-cache.', 'Pas de bronzage aujourd\'hui !',
    'Tiens, un nuage en forme de citron !', 'Un peu frais, pour une citronnade !',
  ],
  // remerciements et au revoir
  thanks: [
    'Merci, au revoir !', 'Merci beaucoup !', 'Bonne journée, jeune homme !', 'Merci, et bon courage !',
    'À demain, peut-être !', 'Merci, c\'était parfait.', 'Au revoir, Camille !', 'Merci, mon grand !',
    'Je reviendrai, promis !', 'Garde la monnaie !', 'Merci, bonne vente !', 'Allez, à bientôt !',
    'Merci ! Je file à la plage.', 'Bonne fin de journée !', 'Merci ! Je le dirai à mes amis.',
    'Salut, et merci !', 'Je repasse ce soir !', 'Merci, tu es un champion !', 'Ciao, et merci !',
    'Merci, ça m\'a fait plaisir.', 'Au revoir, petit commerçant !', 'Merci, et à l\'année prochaine !',
    'À la prochaine !', 'Merci ! Elle est super !',
  ],
  // clients étrangers : anglais, allemand, néerlandais
  en_order: ['One lemonade, please!', 'Hello! One glass, please.', 'A lemonade for me, please!', 'Can I have a lemonade?', 'One cold lemonade, please!'],
  en_order2: ['Two lemonades, please!', 'Two glasses, please!', 'Two cold ones, please!'],
  en_thanks: ['Lovely, thank you!', 'Thank you, goodbye!', 'Delicious, thanks!', 'Is it homemade?', 'Thanks, young man!', 'Very refreshing!'],
  de_order: ['Eine Limonade, bitte!', 'Hallo! Eine Limonade, bitte.', 'Einmal Limonade, bitte!'],
  de_order2: ['Zwei Limonaden, bitte!', 'Eins, zwei… zwei, bitte!'],
  de_thanks: ['Danke schön!', 'Sehr gut!', 'Lecker, danke!', 'Vielen Dank, tschüss!', 'Wunderbar!'],
  nl_order: ['Een limonade, alstublieft!', 'Hallo! Een limonade, graag.', 'Eén glas, alstublieft!'],
  nl_order2: ['Twee limonades, alstublieft!', 'Twee glazen, graag!'],
  nl_thanks: ['Dank je wel!', 'Lekker!', 'Heerlijk, dank je!', 'Tot ziens!', 'Heel lekker, hoor!'],
  // tour en skate (skate.js) : le passant qui croise Camille, puis la réponse de Camille (même rang)
  balade_v: [
    'Salut Camille ! Belle glisse !', 'Tu ne vends pas, là ?', 'Joli skate ! Il est neuf ?', 'Tu fais une pause ?',
    'Attention aux piétons, hein !', 'Il fait beau pour rouler !', 'Tu as mis ton casque, bravo !', 'Ta citronnade est bonne ?',
    'Tu sais faire des figures ?', 'Tu as fini ta journée ?', 'La mer est belle aujourd\'hui.', 'Tu me gardes un verre ?',
    'Mon fils fait du skate aussi !', 'Tu vas vite, dis donc !', 'Tu as vu les cerfs-volants ?', 'C\'est toi, le roi de la digue ?',
    'Tu t\'entraînes pour un concours ?', 'Ton stand est tout seul !', 'Belle journée, hein ?', 'Tu habites près d\'ici ?',
    'Le vent est bon pour la voile.', 'Hé ! Tu me prêtes ton skate ?',
  ],
  balade_c: [
    'Merci ! Je fais une petite pause.', 'Si, je reviens tout de suite !', 'C\'est un cadeau de Papi !', 'Oui, deux minutes seulement !',
    'Promis, je roule doucement.', 'Le plus beau temps de l\'été !', 'Toujours, c\'est la règle !', 'La meilleure ! Viens goûter !',
    'Juste un petit saut !', 'Non, je retourne au stand !', 'On voit jusqu\'au Havre !', 'Bien sûr, à tout à l\'heure !',
    'Il peut venir rouler avec moi !', 'Pas trop, je fais attention !', 'Oui, ils sont magnifiques !', 'Le roi de la citronnade !',
    'Non, je me dégourdis les jambes.', 'J\'y retourne, il m\'attend !', 'Parfaite pour une citronnade !', 'Chez Papi et Mamie, cet été.',
    'Et pour mon skate aussi !', 'Ce soir, d\'accord !',
  ],
  // n° 274 (flowers.js) : la petite fille qui offre un bouquet du marché, puis le merci de Camille
  fleurs_v: [
    'C\'est pour toi !', 'Elles sentent bon !', 'Tiens, des fleurs pour toi !', 'Je les ai choisies au marché !',
    'Un bouquet pour ton stand !', 'C\'est un cadeau !', 'Pour le marchand de citronnade !', 'Sens comme elles sentent bon !',
    'Maman m\'a aidée à les choisir.', 'J\'ai pris les plus jolies !', 'Elles sont jaunes, comme toi !', 'Pour te dire merci !',
  ],
  fleurs_c: [
    'Merci, elles sont belles !', 'Oh, merci beaucoup !', 'Elles sont magnifiques, merci !', 'Je les mets sur ma table !',
    'Quel joli bouquet, merci !', 'Merci ! Elles sentent bon.', 'Comme c\'est gentil, merci !', 'Elles vont égayer mon stand !',
  ],
  // stand fermé un moment (motif 'away', « Je reviens vite ! »)
  away: [
    'Ah, c\'est fermé…', 'Il n\'y a personne ?', 'Le vendeur est parti ?', 'Zut, il n\'est pas là !',
    'Je repasserai plus tard.', 'Oh, le stand est vide !', 'Camille ? Tu es où ?', 'Fermé ? Dommage !',
    'Il est parti déjeuner, peut-être.', 'Bon, je reviendrai.', 'Personne pour me servir ?',
    '« Je reviens vite »… d\'accord !', 'Pas de chance, c\'est fermé.', 'Il reviendra quand, le petit ?',
    'J\'avais tellement soif…', 'Tant pis, j\'irai me baigner.', 'On dirait qu\'il fait une pause.',
    'Hé ho ! Il y a quelqu\'un ?', 'Je reviens dans un moment, alors.', 'Le stand fait la sieste ?',
    'Oh non, pas maintenant !', 'Je repasserai après la plage.',
  ],
  // remarques des promeneurs et des clients (remarks.js), selon le matériel de Camille
  // sans caisse enregistreuse
  nocaisse: [
    'C\'est nul, il met l\'argent dans sa poche !', 'Il lui faudrait une caisse enregistreuse.', 'Il range ses sous dans sa poche ?',
    'Tu n\'as pas de caisse, mon grand ?', 'Une caisse, ce serait plus pratique !', 'Attention, tes pièces vont tomber !',
    'Ta poche va déborder de pièces !', 'Où est la caisse ? Dans sa poche !', 'Une boîte à sous, ce serait mieux.',
    'Il compte les pièces dans sa main !', 'Moi, je lui offrirais une caisse.', 'Ça sonne, ses poches, quand il bouge !',
    'Une vraie caisse, et ce serait parfait.', 'Ses poches sont pleines de pièces !', 'Il lui manque juste une caisse.',
    'Dring ! Ah non, il n\'a pas de caisse.',
  ],
  // petite table (stand 0, parfois 1)
  small: [
    'C\'est tout petit, son magasin.', 'Il est pauvre, on dirait…', 'Une simple table pliante, c\'est tout ?',
    'Son stand tient dans un sac !', 'Une petite table, et c\'est parti !', 'Le plus petit magasin de la digue !',
    'Même pas un parasol ?', 'Il n\'a pas beaucoup de place, le pauvre.', 'C\'est minuscule, mais ça sent bon !',
    'Un jour, il aura une grande boutique.', 'Sa table est toute petite !', 'Il travaille avec presque rien.',
    'Une table et une chaise, c\'est courageux.', 'Ça commence petit, les grands magasins.', 'Il lui faudrait un vrai stand.',
    'Pas de toit ? Et s\'il pleut ?',
  ],
  // enfants qui passent
  kids: [
    'C\'est pas juste, il est obligé de travailler !', 'Il ne va pas à la plage, lui ?', 'Pourquoi il travaille pendant les vacances ?',
    'Moi aussi, je veux un magasin !', 'Il a de la chance, il gagne des sous !', 'Maman, je peux vendre des citronnades ?',
    'Il ne joue jamais, ce garçon ?', 'Il travaille, et nous on fait des châteaux !', 'Tu viens jouer au ballon après ?',
    'Il a mon âge et il a un magasin !', 'Moi, je vendrais des bonbons.', 'Il est trop fort, il rend la monnaie !',
    'Les vacances, c\'est pour jouer, non ?', 'On fait la course jusqu\'au stand ?', 'Quand je serai grand, j\'aurai un stand.',
    'Il a le droit de rester là tout l\'été ?',
  ],
  // questions curieuses
  curious: [
    'Tu fais du jus d\'orange aussi ?', 'Ah, tu ressembles à un acteur !', 'Faites-vous du café, jeune homme ?',
    'Tu vends des glaces aussi ?', 'C\'est toi qui presses les citrons ?', 'Les citrons viennent d\'où ?',
    'Tu as quel âge, petit ?', 'Tu vas à quelle école ?', 'Tu as des crêpes ?', 'Tu fais aussi de la limonade à la menthe ?',
    'Il y a du sucre, dans ta citronnade ?', 'Tu es là tous les jours ?', 'Tu habites à Villers ?',
    'Tes grands-parents savent que tu es là ?', 'Tu as des pailles ?', 'Où sont les toilettes, s\'il te plaît ?',
    'Tu sais à quelle heure est la marée ?', 'C\'est loin, le casino ?', 'Tu as vu passer un chien blanc ?',
    'Tu fais des gaufres, aussi ?', 'Tu gardes les sous pour quoi faire ?', 'On t\'a déjà vu à la télé, non ?',
  ],
  // pétanque au bout de la digue (n° 272, east.js) : retraités, puis familles
  petanque: [
    'Elle est devant !', 'Tu tires ou tu pointes ?', 'Oh, le beau carreau !', 'Mesure, mesure !', 'Le point est pour nous !',
    'Pointe-moi ça doucement…', 'Elle embrasse le cochonnet !', 'Trop longue, celle-là !', 'Allez, tire-la !',
    'Elle est courte…', 'Té, regarde-moi ça !', 'Ça se joue au millimètre !', 'Tu as le point, à toi de jouer.',
    'Encore une mène et on rentre.', 'Celle-là, elle est pour la photo !', 'Elle roule, elle roule…',
    'Ah, elle a tapé la bordure !', 'Il est où, le cochonnet ?', 'Belle boule, mon vieux !', 'On n\'a pas encore perdu !',
  ],
  petanque_kids: [
    'Papa, c\'est à moi de lancer !', 'J\'ai le point ! J\'ai le point !', 'Elle est où, ma boule ?', 'Vas-y, lance-la doucement.',
    'Bravo, en plein sur le cochonnet !', 'Je peux lancer le cochonnet ?',
  ],
  // V3, A8 : familles, animaux, sport et loisirs (catalog-life.js, n° 22 à 60) ; jamais utilisées par les clients
  cat0c: ['Voilà, bonne balade !', 'Et voilà, avec le sourire !', 'Voilà, tout frais !'],
  cat22a: ['Mon ballon ! Il s\'envole !', 'Oh non, mon ballon ! Reviens !'],
  cat22b: ['Au revoir, ballon !', 'Il va traverser la Manche !'],
  cat23k: ['Papa, j\'ai soif !', 'Maman, on peut avoir un verre ?', 'Dis, on s\'arrête ? J\'ai chaud !'],
  cat23p: ['Un verre pour lui, s\'il vous plaît.', 'D\'accord, un petit verre alors !'],
  cat24a: ['Snif… J\'ai trop chaud !', 'Bouhouhou ! J\'ai soif !'],
  cat24p: ['Ne pleure plus, je t\'offre un verre.', 'Tiens, ça va te consoler.'],
  cat24b: ['Oh merci ! Elle est super bonne !', 'Hihi ! C\'est tout frais !'],
  cat25a: ['Dernier arrivé a perdu !', 'Je suis le plus rapide !'],
  cat25b: ['Attends-moi ! Pas si vite !', 'Tricheur, tu es parti avant !'],
  cat26a: ['Aïe, aïe, aïe !', 'Oups ! La trottinette a glissé !'],
  cat26b: ['Ça va, je n\'ai rien !', 'Pas mal ! Je recommence !'],
  cat27a: ['On reste en file, les enfants !', 'Chacun tient la main de son voisin !'],
  cat27b: ['On a faim ! C\'est bientôt midi ?', 'Mademoiselle, j\'ai mal aux pieds !'],
  cat29a: ['Gaga ! Gaaa !', 'Bababa ! Ta !'],
  cat29b: ['Oui, des citrons, mon trésor !', 'Tu veux goûter ? Plus tard !'],
  cat30a: ['Tu veux échanger une carte ?', 'J\'ai la rare ! Tu me donnes quoi ?'],
  cat30b: ['Pas de cartes, mais elle est belle !', 'Je ne collectionne pas encore !'],
  cat30c: ['Dommage ! À une autre fois !', 'Tant pis, je garde ma rare !'],
  cat31a: ['Regarde mes bulles !', 'Elles montent jusqu\'au ciel !'],
  cat32a: ['J\'ai trop chaud ! Un verre !', 'Vite, un verre, je suis tout mouillé !'],
  cat32b: ['Tiens, tu t\'es bien rafraîchi !', 'Attention, ne glisse pas !'],
  cat33a: ['Lucas, reviens !', 'Lucas ! Reviens ici tout de suite !'],
  cat33b: ['Attrape-moi si tu peux !', 'Pas envie ! Je veux la mer !'],
  cat34a: ['Deux verres, s\'il te plaît !', 'Deux citronnades, pareilles !'],
  cat34b: ['Comme vous êtes pareils !', 'Voilà, deux verres identiques !'],
  cat35a: ['Un… deux… trois… Ça suffit ?', 'J\'ai tout mon argent de poche !'],
  cat35b: ['Pour toi, ça ira !', 'Tu as le compte, bravo !'],
  cat37a: ['Rex ! Reviens ici !', 'Viens ici, vilain chien !'],
  cat38a: ['Hé ! Rends-moi mon citron !', 'Au voleur ! Sale goéland !'],
  cat40a: ['Chut… le chat de la villa dort.', 'Il a élu domicile sous ma table !'],
  cat44a: ['Un papillon ! Il aime les citrons.', 'Tiens, un papillon sur mes citrons !'],
  cat45a: ['Citron ! Citron !', 'Citron ! Bonjour ! Citron !'],
  cat45b: ['Il adore ce mot, excusez-le !', 'Il n\'a que ce mot-là en tête !'],
  cat46a: ['Allez, viens, Biscotte, on va pêcher !', 'Ne traîne pas, le poisson n\'attend pas !'],
  cat47a: ['Va-t\'en, sale guêpe !', 'Pas sur mon sucre, toi !'],
  cat50a: ['Pardon, notre ballon !', 'Désolé, il a rebondi jusqu\'ici !'],
  cat50b: ['Pas de mal, tiens !', 'Il a failli finir dans la citronnade !'],
  cat51a: ['Et un, et deux, en cadence !', 'Le dos droit, les bâtons devant !'],
  cat54a: ['Tu as vu ça ?', 'Regarde, un ollie !'],
  cat54b: ['Bravo ! Quelle figure !', 'Super ! Encore une !'],
  cat56a: ['Chichis, beignets ! Tout chauds !', 'Chichis ! Beignets ! Qui en veut ?'],
  cat57a: ['Attention, ça descend !', 'Poussez, poussez, la digue est à nous !'],
  cat58a: ['Allez, plus vite ! Sautez !', 'Bravo, les sacs sont en tête !'],
  cat59a: ['La mer, toujours la mer…', 'Quelle lumière aujourd\'hui !'],
  cat60a: ['Un grand sourire !', 'Rapprochez-vous un peu !'],
  cat60b: ['Vive les mariés !', 'Que de bonheur sur la digue !'],
  // plage, repères de Villers, vie de la plage (A10, catalog-beach.js)
  plage: [
    'Un phoque ! Là, au large !',
    'Regarde, il nous regarde !',
    'Maman, c\'est un chien de mer ?',
    'Elle bouge encore, la méduse ?',
    'Ne la touche pas avec les doigts !',
    'On a nos bracelets, regarde !',
    'En rang par deux, les enfants !',
    'Le jury passe à la tour de gauche !',
    'Ce château a de vraies douves !',
    'Mon château a même un pont-levis !',
    'Je donne un dix sur dix à celui-là.',
    'Brrr… Elle est glacée, cette eau !',
    'Vite, une citronnade bien fraîche !',
    'Tiens, enroule-toi dans ta serviette !',
    'Regarde ! Une dent de crocodile fossile !',
    'Elle a des millions d\'années, non ?',
    'C\'est quoi, la ligne par terre ?', 'C\'est le méridien de Greenwich !', 'Il passe aussi sous mon lit !',
    'Un sourire, la mer derrière !',
    'Villers-sur-Mer, on y est enfin !',
    'Ici, c\'est le méridien zéro, tu sais.',
    'Arrête, tu inventes encore !',
    'Si, regarde la ligne par terre !',
    'Hop ! Je saute à l\'hémisphère ouest !',
    'Et hop, retour à l\'est !',
    'Un panier de tomates, deux melons…',
    'Les cerises du marché sont superbes !',
    'Bonjour Camille ! Ça pousse bien !',
    'Bonjour ! Elles sont magnifiques !',
    'Pardon, je soulève mes sacs !',
    'Rapporte, Biscotte ! Rapporte !',
    'Où est la glacière ?',
    'Les chaises, les enfants !',
    'Les parasols sont prêts, bonne journée !',
    'Il vole ! Mon poisson vole !',
    'Encore une minute, la lumière est belle.',
    'Allez, tout le monde à l\'eau !',
    'Ma bouée ! Rattrapez ma bouée !',
    'Chauds, les beignets ! Chauds !',
    'Beignets tout frais, un euro !',
    'Maman, regarde mon trou !',
    'À toi le frisbee !',
    'Elle est bonne, l\'eau !',
    'Je creuse jusqu\'en Chine !',
    'Le tracteur ramasse les cailloux.',
  ],
  // ---- V3, A9 : météo, gags et indices de la veille (catalog-weather.js ; l'ordre compte : lu par rang) ----
  meteo_wind: [
    'Ma casquette ! Rattrapez ma casquette !', 'Hé ! Reviens, sale casquette !', 'Ça forcit ! On ferme les parasols !',
    'Le vent se lève, on range tout !', 'Tiens bon ton parasol, Jacques !', 'Mes gobelets ! Attrapez-les !',
    'Zut, le vent a tout renversé !', 'Un cerf-volant dans mon auvent !', 'Pardon ! Il m\'a échappé !',
    'Merci, jeune homme ! Il est tout neuf.', 'Quelle rafale ! Accrochez-vous !', 'Je les ramasse, ne bougez pas !',
  ],
  meteo_gag: [
    'Il me copie ! Il fait tout comme moi !', 'Bravo l\'artiste !', 'Il est très drôle, ce mime !',
    'Un pied dans chaque hémisphère !', 'Souris ! Tu es pile sur la ligne !', 'Prends-moi en entier, avec la plage !',
    'Paléospace : venez voir les fossiles !', 'Un prospectus ? Offert par un dinosaure !', 'Grrr ! Visitez le Paléospace !',
    'Ohé du bateau ! Coucou la plage !', 'Aïe ! Qui a laissé ça par terre ?', 'Pardon, monsieur ! Je le range !',
    'Bravo les mariés !', 'Quel beau mariage !', 'Rex ! Tu es tout seul ?', 'Tiens, bois un peu, mon chien.',
    'Rex ! Te voilà, vilain !', 'Merci de l\'avoir gardé !', 'Regardez, une montgolfière !',
    'Un colis pour Camille !', 'Merci ! Il est lourd !', 'Un nouveau presse-agrume ! Génial !',
    'Un citron tout tordu ! Merci !', 'Pouet pouet ! Désolé du retard !', 'On est tes plus fidèles clients !',
    'Les sauveteurs ! Ça doit être grave !',
  ],
  meteo_wx: [
    'On n\'y voit rien dans ce brouillard !', 'Brr, la brume est épaisse ce matin.', 'Les bateaux ont disparu !',
    'Ça se lève, on revoit le large !', 'Regardez, un arc-en-ciel !', 'Enfin le soleil ! On y retourne !',
    'Un orage éclate au loin sur Le Havre !', 'Regarde l\'horizon, tout est noir !', 'Vite, je range mon stand !',
    'Quel coup de tonnerre !', 'Vite, abritons-nous chez Camille !', 'Ouf, on est au sec sous l\'auvent !',
    'Merci de nous faire de la place !', 'Bonjour Camille ! Belle matinée !', 'Bonne course !',
    'Pas de train ce matin, mes cousins de Paris ne viendront pas !', 'On a pris le bus depuis Deauville !',
    'Le train est en panne, quelle galère !',
  ],
  meteo_veille: [
    'Demain, drapeau rouge, ça va souffler.', 'Merci, j\'en tiens compte pour ma commande !',
    'Radio : canicule demain, jusqu\'à 35 degrés !', 'Alors je prends de la glace ce soir !',
    'Demain, le marché s\'installe ici !', 'Le camion arrive déjà, ça va grouiller !',
    'Ciel rouge ce soir, beau temps demain !',
  ],
};

const CATALOG_KEYS = Object.keys(PHRASES).filter((k) => /^cat\d/.test(k)); // listes de catalog-life.js

// Situations principales (au moins 20 répliques chacune) : listes de PHRASES qui les composent.
export const SITUATIONS = {
  ask:['ask'], order:['order', 'order2'], price:['price'], lukewarm:['lukewarm'], wait:['wait'], stock:['stock'],
  compliment:['fresh', 'taste', 'stand', 'seller'], weather:['hot', 'wind', 'cloud'], thanks:['thanks'],
  foreign:['en_order', 'en_order2', 'en_thanks', 'de_order', 'de_order2', 'de_thanks', 'nl_order', 'nl_order2', 'nl_thanks'],
  away:['away'], remark:['nocaisse', 'small', 'kids', 'curious'], balade:['balade_v', 'balade_c'], fleurs:['fleurs_v', 'fleurs_c'], petanque:['petanque', 'petanque_kids'],
  // V3, A8 : numéros 22 à 60 du catalogue (catalog-life.js)
  catalogue:CATALOG_KEYS,
  plage:['plage'],
  meteogags:['meteo_wind', 'meteo_gag', 'meteo_wx', 'meteo_veille'], // V3, A9
};

export const LANGS = ['en', 'en', 'de', 'nl']; // langue d'un client étranger : LANGS[id % 4]
export const langOf = (clientId) => LANGS[clientId % LANGS.length];

/**
 * Réplique d'une situation, tirée avec rng (générateur de l'appelant : même graine, même suite).
 * kind : clé de PHRASES ou de SITUATIONS (tirage dans toutes ses listes).
 * ctx.memo (objet de l'appelant) garde la dernière réplique de chaque situation : jamais deux fois de suite la même.
 * Un seul appel à rng par tirage.
 */
export function pickPhrase(kind, rng, ctx = {}) {
  const list = PHRASES[kind] || (SITUATIONS[kind] || []).flatMap((k) => PHRASES[k]);
  if (!list.length) return '';
  const memo = ctx.memo, last = memo ? memo[kind] : ctx.avoid;
  const k = list.indexOf(last);
  let i;
  if (k < 0 || list.length === 1) i = Math.floor(rng() * list.length);
  else { i = Math.floor(rng() * (list.length - 1)); if (i >= k) i++; }
  if (memo) memo[kind] = list[i];
  return list[i];
}

// Réplique fixe pour un numéro (client) : sans état ni aléa, pour les fonctions appelées à chaque image.
export function phraseAt(kind, n) {
  const list = PHRASES[kind] || [];
  return list.length ? list[((n % list.length) + list.length) % list.length] : '';
}

export function allPhrases() { return Object.values(PHRASES).flat(); }
