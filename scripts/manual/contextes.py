# Contextes des crises, rédigés à la main à partir des pages Wikipédia citées (lues le 26 décembre 2026).
# Lancer depuis la racine : python3 scripts/manual/contextes.py  →  site/data/contextes.json
import json
MAJ = '2026-12-26'
C = []
def c(id, titre, pays, sources, qui, pourquoi, reperes, maintenant, frontiere=None):
    C.append(dict(id=id, titre=titre, pays=pays.split(), frontiere=frontiere.split() if frontiere else None, maj=MAJ,
                  qui=qui, pourquoi=pourquoi, reperes=reperes, maintenant=maintenant, sources=sources.split()))

c('ukraine', 'Russie contre Ukraine', 'UKR RUS BLR', 'Russo-Ukrainian_war',
  [['Russie', 'attaquant, présidée par Vladimir Poutine'], ['Ukraine', 'pays envahi, présidée par Volodymyr Zelensky, aidée militairement par de nombreux pays'],
   ['Corée du Nord', 'a envoyé des soldats combattre aux côtés de la Russie dans la région russe de Koursk'], ['Biélorussie', "a accueilli des troupes russes avant l'invasion"]],
  "En 2014, après la fuite du président ukrainien prorusse Viktor Ianoukovytch, la Russie annexe la Crimée et soutient des séparatistes armés dans le Donbass (est). Fin 2021, Vladimir Poutine conteste le droit de l'Ukraine à exister et exige qu'elle n'entre jamais dans l'OTAN.",
  [['2014', 'Annexion de la Crimée, début de la guerre du Donbass'], ['2015', 'Accords de Minsk II, jamais pleinement appliqués'], ['24 février 2022', 'Invasion à grande échelle'], ['avril 2022', "La Russie renonce à prendre Kyiv"], ['septembre 2022', 'La Russie proclame l’annexion de quatre régions qu’elle occupe en partie'], ['août 2024', 'Incursion ukrainienne dans la région de Koursk']],
  "Depuis fin 2022, chaque camp ne gagne que peu de terrain. La Russie refuse un cessez-le-feu (porte-parole du Kremlin, octobre 2026). La mer Noire est devenue très dangereuse pour la navigation.")

c('gaza', 'Israël et le Hamas, guerre de Gaza', 'ISR PSE', 'Gaza_war',
  [['Israël', "mène l'offensive et occupe une grande partie de la bande de Gaza"], ['Hamas', 'mouvement islamiste palestinien, qui gouvernait Gaza avant la guerre'],
   ['États-Unis', "principal soutien militaire et diplomatique d'Israël, auteurs du plan de paix"], ['Conseil de la paix', 'instance présidée par Donald Trump, chargée de superviser la suite à Gaza']],
  "La guerre s'inscrit dans le conflit israélo-palestinien, non réglé. Elle commence le 7 octobre 2023 par une attaque du Hamas contre Israël : 1 195 morts et 251 otages.",
  [['27 octobre 2023', 'Invasion israélienne de Gaza'], ['10 octobre 2025', 'Troisième cessez-le-feu, après accord sur la première phase du plan américain'], ['6 juillet 2026', "L'administration civile du Hamas démissionne"], ['31 juillet 2026', 'Accord de désarmement du Hamas, conditionné à la reconstruction et au retrait israélien']],
  "Le cessez-le-feu n'a pas mis fin aux frappes israéliennes. Israël contrôlait environ 65 % de la bande en octobre 2026. Bilan : plus de 74 000 Palestiniens tués depuis 2023. La Cour internationale de justice examine une accusation de génocide, qu'Israël rejette.")

c('soudan', 'Soudan : armée contre paramilitaires', 'SDN ARE', 'Sudanese_civil_war_(2023–present)',
  [['Armée soudanaise', 'dirigée par le général Abdel Fattah al-Burhan, chef du pouvoir militaire'], ['Forces de soutien rapide (FSR)', 'paramilitaires du général « Hemedti », issus des milices janjawids du Darfour'],
   ['Émirats arabes unis', 'accusés d’armer les FSR via le Tchad et la Libye ; ils le nient'], ['Russie', 'arme l’armée depuis mi-2024, pour obtenir une base navale sur la mer Rouge et de l’or']],
  "Les deux généraux renversent ensemble le gouvernement de transition en 2021, puis s'opposent sur l'intégration des FSR dans l'armée : les FSR voulaient dix ans, l'armée deux.",
  [['15 avril 2023', "Les FSR attaquent des bases de l'armée, notamment à Khartoum"], ['mars 2025', "L'armée reprend Khartoum"], ['octobre 2025', 'Les FSR prennent El Fasher, au Darfour : massacres'], ['janvier 2026', 'Le gouvernement revient à Khartoum']],
  "Les combats se concentrent au Kordofan, où l'armée menait une offensive en novembre 2026. Les FSR se financent surtout par l'or exporté vers les Émirats. Près de 12 millions de déplacés ; les morts sont mal comptés, peut-être plus de 150 000.")

c('rdc-rwanda', 'RD Congo et Rwanda : la guerre du M23', 'COD RWA', 'M23_campaign_(2022–present) Democratic_Republic_of_the_Congo–Rwanda_relations',
  [['M23', 'rébellion soutenue par le Rwanda'], ['Rwanda', 'présidé par Paul Kagame ; nie soutenir le M23. Un rapport de l’ONU estimait en 2024 à 3 000 à 4 000 ses soldats sur place'],
   ['RD Congo', 'présidée par Félix Tshisekedi, appuyée par des milices « Wazalendo »'], ['FDLR', 'groupe armé hutu que le Rwanda accuse Kinshasa d’utiliser']],
  "Après le génocide de 1994, des millions de Hutus fuient au Congo ; le Rwanda y mène deux guerres. Kigali dit se protéger des FDLR et défendre les Tutsis du Kivu. Des experts et l'ONU mettent plutôt en avant l'accès aux minerais du Kivu.",
  [['2021-2022', 'Le M23 reprend les armes'], ['janvier 2025', 'Il prend Goma ; la RD Congo rompt avec le Rwanda'], ['février 2025', 'Il prend Bukavu'], ['4 décembre 2025', 'Accord de paix signé']],
  "L'accord de décembre 2025 n'a pas arrêté les combats. En octobre 2026, l'ancien président congolais Joseph Kabila a formé un front d'opposition.", 'COD RWA')

c('birmanie', 'Birmanie : la guerre civile', 'MMR', 'Myanmar_civil_war_(2021–present)',
  [['Armée birmane', 'auteur du coup d’État ; son chef Min Aung Hlaing est devenu président en 2026'], ['Gouvernement d’unité nationale', 'gouvernement en exil issu des élus renversés'],
   ['Armées ethniques', 'groupes armés des minorités, dont l’Armée d’Arakan à l’ouest'], ['Chine et Russie', 'principaux fournisseurs d’armes du pouvoir militaire']],
  "Le 1er février 2021, l'armée renverse le gouvernement civil élu. La répression des manifestations transforme les révoltes anciennes des minorités en guerre générale.",
  [['1er février 2021', 'Coup d’État'], ['octobre 2023', 'Grande offensive des rebelles (opération 1027)'], ['août 2024', 'Les rebelles prennent la ville de Lashio'], ['2025', 'Contre-offensive de l’armée ; sous pression chinoise, un groupe rebelle évacue Lashio']],
  "Les combats continuent dans de nombreuses régions. L'ONU recensait en septembre 2026 au moins 8 384 civils tués par l'armée depuis le coup d'État.")

c('sahel', 'Sahel : juntes contre djihadistes et rebelles', 'MLI BFA NER', 'Mali_War Alliance_of_Sahel_States',
  [['Juntes du Mali, du Burkina Faso et du Niger', 'réunies dans l’Alliance des États du Sahel ; au Mali, Assimi Goïta'], ['JNIM', 'coalition djihadiste affiliée à al-Qaïda'],
   ['État islamique au Sahel', 'rival djihadiste du JNIM'], ['FLA', 'rebelles touaregs qui revendiquent le nord du Mali (Azawad)'], ['Africa Corps', 'forces russes qui ont remplacé les troupes occidentales']],
  "En 2012, une rébellion touarègue puis des groupes djihadistes s'emparent du nord du Mali. La France intervient en 2013. Les djihadistes s'étendent ensuite, les militaires prennent le pouvoir et rompent avec la France.",
  [['janvier 2012', 'Début de la guerre du Mali'], ['2020-2021', 'Coups d’État militaires au Mali'], ['2023', 'Alliance des États du Sahel'], ['2025', 'Les trois pays quittent la CEDEAO'], ['25 avril 2026', 'Offensive conjointe des Touaregs et du JNIM, jusqu’à Bamako']],
  "L'armée malienne et les Russes ont repris la ville de Kidal en octobre 2026. Les trois juntes ont repoussé le retour promis des civils au pouvoir.")

c('iran', 'Iran contre États-Unis et Israël ; détroit d’Ormuz', 'IRN USA ISR', '2026_Iran_war 2026_Strait_of_Hormuz_crisis',
  [['États-Unis et Israël', 'ont déclenché la guerre'], ['Iran', 'dirigé par le Guide Mojtaba Khamenei, fils d’Ali Khamenei tué au premier jour'],
   ['Alliés de l’Iran', 'Hezbollah au Liban, Houthis au Yémen'], ['États du Golfe', 'Émirats, Arabie saoudite, Koweït et Bahreïn, visés par l’Iran, ont riposté']],
  "La guerre éclate en pleine négociation sur le nucléaire iranien. Washington invoque la chute du régime, la bombe à empêcher et la répression des manifestants ; ses critiques y voient une guerre d'agression contraire au droit international.",
  [['juin 2025', 'Guerre des douze jours'], ['28 février 2026', 'Frappes américaines et israéliennes ; l’Iran bloque le détroit d’Ormuz'], ['13 avril 2026', 'Blocus naval américain des ports iraniens'], ['17 juin 2026', 'Accord pour mettre fin à la guerre et aux blocus'], ['8 juillet 2026', 'La trêve s’effondre après des attaques iraniennes contre des navires']],
  "Début novembre 2026, l'Iran refusait de rouvrir le détroit tant que le blocus n'est pas levé et des réparations payées. Avant la guerre, environ un quart du pétrole et un cinquième du gaz liquéfié transportés par mer y passaient.")

c('cuba', 'Cuba et les États-Unis', 'CUB USA', 'Cuba–United_States_relations 2026_United_States_fuel_blockade_on_Cuba',
  [['États-Unis', 'sous Donald Trump, politique de « pression maximale »'], ['Cuba', 'régime à parti unique, présidé par Miguel Díaz-Canel']],
  "La révolution de 1959 puis la nationalisation des biens américains mènent à la rupture de 1961 et à l'embargo. Washington reproche à La Havane son régime et sa politique étrangère ; Cuba dénonce une volonté de domination.",
  [['1961', 'Rupture, débarquement manqué de la baie des Cochons'], ['1962', 'Crise des missiles soviétiques'], ['2015', 'Rétablissement des relations sous Barack Obama'], ['29 janvier 2026', 'Décret menaçant de droits de douane les pays qui livrent du pétrole à Cuba'], ['13 mars 2026', 'La Havane confirme des discussions']],
  "Le blocage du pétrole provoque pénuries et grandes coupures d'électricité. En décembre 2026, selon la presse américaine, Washington pressait les dirigeants cubains de s'exiler, sous la menace du sort de Nicolás Maduro, capturé au Venezuela, et préparait des renforts à sa base de Guantánamo. Un responsable américain n'évoquait pas d'action imminente.")

c('chine', 'Chine et États-Unis, avec la question de Taïwan', 'CHN USA TWN', 'China–United_States_relations Cross-Strait_relations',
  [['Chine', 'dirigée par Xi Jinping, considère Taïwan comme une partie de son territoire'], ['États-Unis', 'reconnaissent Pékin mais gardent des liens non officiels avec Taipei et lui vendent des armes'], ['Taïwan', 'île gouvernée séparément depuis 1949']],
  "Depuis les années 2010, les deux premières économies du monde se disputent la première place : commerce, technologies, mer de Chine du Sud, espionnage, Taïwan.",
  [['1949', 'Les nationalistes se replient à Taïwan'], ['1979', 'Washington reconnaît la République populaire'], ['2018', 'Guerre commerciale'], ['février 2026', 'Xi met en garde Trump sur les ventes d’armes à Taïwan'], ['septembre 2026', 'Sommet de trois jours à Washington']],
  "Les deux capitales disent vouloir une relation stable, mais la pression chinoise continue autour de Taïwan : avions, navires de guerre et garde-côtes en 2026.")

c('coree', 'Les deux Corées', 'PRK KOR', 'North_Korea–South_Korea_relations',
  [['Corée du Nord', 'parti unique dirigé par Kim Jong Un, sous sanctions pour ses programmes nucléaire et balistique'], ['Corée du Sud', 'démocratie depuis 1987, présidée par Lee Jae-myung, alliée des États-Unis']],
  "La péninsule, annexée par le Japon en 1910, est partagée en 1945 entre zones soviétique et américaine, qui deviennent deux États en 1948. La guerre de 1950-1953 s'arrête sur un armistice, sans traité de paix.",
  [['1950-1953', 'Guerre de Corée'], ['2000', 'Premier sommet entre les deux Corées'], ['2018', 'Détente et déclaration de Panmunjom'], ['décembre 2023', 'Kim Jong Un déclare la réunification impossible'], ['juin 2025', 'Séoul coupe ses haut-parleurs de propagande']],
  "Pyongyang traite désormais le Sud comme un État hostile distinct et a abandonné sa revendication sur lui. Séoul tente l'apaisement.", 'PRK KOR')

c('maghreb', 'Algérie et Maroc', 'DZA MAR', 'Algeria–Morocco_relations Western_Sahara',
  [['Algérie', 'présidée par Abdelmadjid Tebboune, principal soutien du Front Polisario'], ['Maroc', 'royaume de Mohammed VI, qui tient la majeure partie du Sahara occidental'], ['Front Polisario', 'mouvement indépendantiste sahraoui']],
  "Deux différends se cumulent : le tracé hérité de la colonisation (guerre des Sables) et surtout le Sahara occidental. S'y ajoute le rapprochement du Maroc avec Israël.",
  [['1963', 'Guerre des Sables'], ['1975', 'Début de la guerre du Sahara occidental'], ['1994', 'Fermeture de la frontière, après un attentat à Marrakech'], ['2020', 'Le Maroc normalise ses relations avec Israël'], ['août 2021', 'Alger rompt les relations diplomatiques']],
  "La frontière reste fermée. En octobre 2025, le Conseil de sécurité de l'ONU a retenu le plan d'autonomie marocain comme base de négociation, ce qui renforce la position de Rabat.", 'DZA MAR')

c('inde-pakistan', 'Inde et Pakistan', 'IND PAK', 'India–Pakistan_relations Kashmir_conflict',
  [['Inde', 'dirigée par Narendra Modi'], ['Pakistan', 'accusé par l’Inde de soutenir des groupes armés au Cachemire']],
  "La partition de l'Inde britannique en 1947 crée les deux États, au prix de massacres et d'environ 15 millions de déplacés. Chacun revendique tout le Cachemire. Les deux pays ont l'arme nucléaire.",
  [['1947', 'Partition et première guerre du Cachemire'], ['1971', 'Guerre et naissance du Bangladesh'], ['1972', 'Ligne de contrôle fixée au Cachemire'], ['2019', "L'Inde supprime l'autonomie de sa partie du Cachemire"], ['avril 2025', 'Attentat de Pahalgam, puis affrontement militaire']],
  "Relations gelées : commerce direct maritime suspendu depuis 2025, visas régionaux retirés aux Pakistanais.", 'IND PAK')

c('inde-chine', 'Inde et Chine', 'IND CHN', 'Sino-Indian_border_dispute China–India_relations',
  [['Inde', "tient l'Arunachal Pradesh, revendiqué par la Chine"], ['Chine', "tient l'Aksai Chin, revendiqué par l'Inde"]],
  "La frontière himalayenne n'a jamais été fixée d'un commun accord : la Chine rejette la ligne McMahon tracée en 1914 par les Britanniques avec le Tibet.",
  [['1962', 'Guerre sino-indienne'], ['juin 2020', 'Affrontements au corps à corps, des dizaines de morts'], ['août 2025', 'Rapprochement, après de lourds droits de douane américains contre l’Inde']],
  "Le dialogue a repris (visas, investissements), mais la frontière reste disputée et les différends commerciaux persistent.", 'IND CHN')

c('armenie-azerbaidjan', 'Arménie et Azerbaïdjan', 'ARM AZE', 'Armenia–Azerbaijan_relations',
  [['Azerbaïdjan', 'présidé par Ilham Aliev, vainqueur militaire'], ['Arménie', 'dirigée par le Premier ministre Nikol Pachinian'], ['États-Unis', 'parrains du projet de couloir TRIPP à travers le sud de l’Arménie']],
  "Le Haut-Karabakh, peuplé d'Arméniens mais rattaché à l'Azerbaïdjan à l'époque soviétique, demande en 1988 à rejoindre l'Arménie. Il s'ensuit plusieurs guerres.",
  [['1988-1994', 'Première guerre du Haut-Karabakh, gagnée par les Arméniens'], ['2020', 'L’Azerbaïdjan reprend une grande partie des territoires'], ['septembre 2023', 'Offensive finale : la république autoproclamée se dissout'], ['8 août 2025', 'Engagement des deux pays sur un accord de paix']],
  "La normalisation avance (premiers échanges commerciaux en 2026), mais il n'y a pas encore de relations diplomatiques.", 'ARM AZE')

c('serbie-kosovo', 'Serbie et Kosovo', 'SRB UNK', 'Kosovo–Serbia_relations',
  [['Serbie', 'considère le Kosovo comme sa province'], ['Kosovo', 'indépendant depuis 2008, reconnu par 110 des 193 membres de l’ONU'], ['Union européenne', 'médiatrice du dialogue']],
  "Le Kosovo, à majorité albanaise, était une province serbe. Après la guerre de 1998-1999 et l'intervention de l'OTAN, il est placé sous administration de l'ONU, puis proclame son indépendance. Le nord, à majorité serbe, reste sous influence de Belgrade.",
  [['1999', 'Fin de la guerre, résolution 1244 de l’ONU'], ['2008', 'Indépendance proclamée'], ['2013', 'Accord de Bruxelles'], ['2023', 'Accord de normalisation accepté sous l’égide de l’UE']],
  "La Serbie ne reconnaît toujours pas le Kosovo et s'oppose à son entrée dans les organisations internationales.", 'SRB UNK')

c('essequibo', 'Venezuela et Guyana : l’Essequibo', 'VEN GUY', 'Guyana–Venezuela_territorial_dispute',
  [['Guyana', 'administre la région, soit environ les deux tiers de son territoire'], ['Venezuela', 'la revendique et l’a déclarée État vénézuélien'], ['ExxonMobil', 'pétrolier américain qui exploite au large, avec l’accord du Guyana']],
  "Un arbitrage de 1899 a attribué la région à la colonie britannique ; le Venezuela le juge truqué. Les découvertes de pétrole en mer depuis 2015 ont ravivé le différend.",
  [['1899', 'Sentence arbitrale de Paris'], ['1966', 'Accord de Genève, à l’indépendance du Guyana'], ['2018', 'Affaire portée devant la Cour internationale de justice'], ['décembre 2023', 'Référendum vénézuélien sur l’annexion'], ['mars 2024', 'Loi vénézuélienne créant l’État de Guayana Esequiba']],
  "Le Venezuela conteste la compétence de la Cour ; le Guyana garde le contrôle du terrain.", 'VEN GUY')

c('ethiopie-erythree', 'Éthiopie et Érythrée', 'ETH ERI', 'Eritrea–Ethiopia_relations',
  [['Éthiopie', 'dirigée par Abiy Ahmed, sans accès à la mer'], ['Érythrée', 'dirigée par Issaias Afwerki, riveraine de la mer Rouge']],
  "L'Érythrée s'est séparée de l'Éthiopie en 1993 après une longue guerre. La recherche éthiopienne d'un accès à la mer Rouge inquiète Asmara depuis 2024.",
  [['1998', 'Guerre frontalière'], ['2018', 'Paix signée par Abiy Ahmed'], ['2020', 'Les deux armées alliées dans la guerre du Tigré'], ['octobre 2026', 'L’Éthiopie ferme son ambassade ; l’Érythrée rompt les relations']],
  "Rupture diplomatique totale et risque d'un nouveau conflit, sur fond de présence érythréenne dans des zones frontalières du Tigré.", 'ETH ERI')

c('afghanistan-pakistan', 'Afghanistan et Pakistan', 'AFG PAK', 'Afghanistan–Pakistan_relations',
  [['Pakistan', 'a longtemps soutenu les talibans, aujourd’hui ses adversaires'], ['Talibans afghans', 'au pouvoir à Kaboul depuis 2021'], ['TTP', 'talibans pakistanais ; Islamabad accuse Kaboul de les abriter, Kaboul le nie']],
  "L'Afghanistan n'a jamais accepté la « ligne Durand », frontière coloniale qui coupe les terres pachtounes. Les attaques du TTP ont fait basculer la relation.",
  [['1994', 'Le renseignement pakistanais aide à créer les talibans'], ['2021', 'Retour des talibans à Kaboul'], ['2023', 'Début des expulsions massives d’Afghans du Pakistan'], ['février 2026', 'Frappes aériennes et guerre ouverte']],
  "Les grands postes-frontières sont fermés, ce qui bloque le commerce ; plus d'un million d'Afghans avaient été expulsés ou poussés au départ fin 2025.", 'AFG PAK')

c('israel-liban', 'Israël et Liban', 'ISR LBN', 'Israel–Lebanon_relations',
  [['Israël', 'occupe une partie du sud du Liban depuis 2026'], ['Liban', 'présidé par Joseph Aoun'], ['Hezbollah', 'mouvement chiite libanais armé, soutenu par l’Iran']],
  "Les deux pays sont officiellement en guerre depuis 1948. L'installation de groupes palestiniens au Sud-Liban puis la naissance du Hezbollah, soutenu par l'Iran et la Syrie, ont entretenu les affrontements.",
  [['1982', 'Invasion israélienne'], ['2000', 'Retrait israélien du Sud'], ['2006', 'Guerre de trente-quatre jours'], ['octobre 2024', 'Nouvelle invasion du Sud'], ['mars 2026', 'Reprise des combats pendant la guerre contre l’Iran'], ['avril 2026', 'Pourparlers directs à Washington']],
  "Un cessez-le-feu avec le Hezbollah a été annoncé le 19 juin 2026, mais des frappes israéliennes ont continué au Sud.", 'ISR LBN')

# Territoires disputés (hachures) : qui tient, qui revendique.
def z(id, titre, pays, sources, ne, tient, revendique, texte):
    C.append(dict(id=id, titre=titre, pays=pays.split(), zone=ne, maj=MAJ, qui=[['Qui contrôle', tient], ['Qui revendique', revendique]],
                  pourquoi=texte, reperes=[], maintenant='', sources=sources.split()))
z('sahara', 'Sahara occidental', 'MAR DZA', 'Western_Sahara', ['W. Sahara'], 'Le Maroc (environ 70 %, dont la côte) ; le Front Polisario (environ 30 %, à l’intérieur)', 'Le Front Polisario, soutenu par l’Algérie, au nom de la République sahraouie',
  "Ancienne colonie espagnole, classée par l'ONU parmi les territoires non autonomes. Le référendum prévu après le cessez-le-feu de 1991 n'a jamais eu lieu. La mission de l'ONU (MINURSO) a pris fin en novembre 2026, faute d'accord au Conseil de sécurité.")
z('cachemire', 'Cachemire', 'IND PAK CHN', 'Kashmir_conflict', ['Jammu and Kashmir', 'Gilgit-Baltistan', 'Aksai Chin', 'Siachen Glacier', 'Shaksam Valley'], 'Inde (environ 55 %), Pakistan (30 %), Chine (15 %, dont l’Aksai Chin)', 'L’Inde et le Pakistan revendiquent l’ensemble de l’ancien État princier',
  "Disputé depuis la partition de 1947. La ligne de contrôle sépare les parties indienne et pakistanaise ; ce n'est pas une frontière reconnue.")
z('arunachal', 'Arunachal Pradesh', 'IND CHN', 'Sino-Indian_border_dispute', ['Arunachal Pradesh'], 'L’Inde, qui en a fait un État', 'La Chine',
  "La Chine rejette la ligne McMahon de 1914, qui place ce territoire en Inde.")
z('golan', 'Plateau du Golan', 'ISR SYR', 'Golan_Heights', ['Golan Heights'], 'Israël, depuis 1967 ; annexé en 1981', 'La Syrie',
  "Seuls les États-Unis (2019) et la Colombie (2026) reconnaissent l'annexion ; le reste de la communauté internationale le considère comme un territoire syrien occupé. Il abrite d'importantes ressources en eau.")
z('crimee', 'Crimée', 'UKR RUS', 'Russo-Ukrainian_war', ['Crimea'], 'La Russie, depuis 2014', 'L’Ukraine',
  "Annexée par la Russie après un référendum jugé illégitime, organisé sous occupation militaire.")
z('chypre-nord', 'Nord de Chypre', 'CYP TUR', 'Northern_Cyprus', ['N. Cyprus'], 'La « République turque de Chypre du Nord », soutenue par l’armée turque et reconnue par la seule Turquie', 'La République de Chypre, membre de l’Union européenne',
  "En 1974, un coup d'État voulant rattacher l'île à la Grèce entraîne l'invasion turque du nord. Une zone tampon de l'ONU coupe l'île et sa capitale, Nicosie.")
z('somaliland', 'Somaliland', 'SOM', 'Somaliland', ['Somaliland'], 'Le gouvernement du Somaliland, autonome depuis 1991', 'La Somalie',
  "Ancien protectorat britannique, uni à la Somalie en 1960 puis séparé en 1991. Israël a été le premier membre de l'ONU à le reconnaître, le 26 décembre 2025.")
z('abkhazie', 'Abkhazie', 'GEO RUS', 'Abkhazia', ['Abkhazia'], 'Les autorités séparatistes, appuyées militairement et financièrement par la Russie', 'La Géorgie',
  "Séparée après la guerre de 1992-1993. Reconnue par la Russie, le Venezuela, le Nicaragua et la Syrie seulement.")
z('ossetie', 'Ossétie du Sud', 'GEO RUS', 'South_Ossetia', ['South Ossetia'], 'Les autorités séparatistes, avec la présence militaire russe', 'La Géorgie',
  "Contrôle consolidé après la guerre russo-géorgienne d'août 2008. Reconnue par la Russie, le Venezuela, le Nicaragua et la Syrie seulement.")

# « seul » : tout titre situé dans ce pays ; « paire » : titre citant les deux ; « mots » : sans accents, en minuscules,
# dans un titre rattaché à l'un des pays de la fiche.
FILS = {
  'ukraine': {'seul': 'UKR', 'mots': 'ukrain|ucrani'}, 'gaza': {'seul': 'PSE', 'mots': 'gaza|hamas'}, 'soudan': {'seul': 'SDN'},
  'rdc-rwanda': {'paire': 'COD RWA', 'mots': 'm23|goma|bukavu|kivu'}, 'birmanie': {'seul': 'MMR'},
  'sahel': {'mots': 'jnim|djihadis|jihadis|yihadis|africa corps|azawad|touareg|tuareg|sahel|kidal'},
  'iran': {'seul': 'IRN', 'mots': 'ormuz|hormuz'}, 'cuba': {'seul': 'CUB'}, 'chine': {'paire': 'CHN USA', 'mots': 'taiwan|taipei|taipei'},
  'coree': {'seul': 'PRK', 'paire': 'PRK KOR'}, 'maghreb': {'paire': 'DZA MAR', 'mots': 'sahara occidental|western sahara|polisario'},
  'inde-pakistan': {'paire': 'IND PAK', 'mots': 'cachemire|kashmir|cachemira'}, 'inde-chine': {'paire': 'IND CHN', 'mots': 'arunachal|ladakh'},
  'armenie-azerbaidjan': {'paire': 'ARM AZE'}, 'serbie-kosovo': {'seul': 'UNK', 'paire': 'SRB UNK'},
  'essequibo': {'paire': 'VEN GUY', 'mots': 'essequibo|esequibo'}, 'ethiopie-erythree': {'paire': 'ETH ERI'},
  'afghanistan-pakistan': {'paire': 'AFG PAK'}, 'israel-liban': {'paire': 'ISR LBN', 'mots': 'hezbollah|hizbul'},
  'sahara': {'mots': 'sahara occidental|western sahara|sahara occidental|polisario'}, 'cachemire': {'mots': 'cachemire|kashmir|cachemira'},
  'arunachal': {'mots': 'arunachal'}, 'golan': {'mots': 'golan'}, 'crimee': {'mots': 'crimee|crimea'},
  'chypre-nord': {'mots': 'chypre du nord|nord de chypre|northern cyprus|norte de chipre'}, 'somaliland': {'mots': 'somaliland|somalilandia'},
  'abkhazie': {'mots': 'abkhaz|abjas'}, 'ossetie': {'mots': 'ossetie|ossetia|osetia'},
}
for x in C: x['fil'] = FILS[x['id']]

json.dump(C, open('site/data/contextes.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(C), 'contextes')
