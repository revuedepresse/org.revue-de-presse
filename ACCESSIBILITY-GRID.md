# Grille des critères applicables — RGAA 5 bêta (126 critères web)

Numérotation relevée le 2026-12-19 dans le dépôt `DISIC/RGAA5`
(`rgaa/content/criteres/`, branche `main`) : les 17 thématiques et les 126 critères web
viennent de ce dépôt, pas d’une reconstitution. Le référentiel est en version bêta et
n’est pas applicable : la version en vigueur reste le RGAA 4.1.2.

L’énoncé des critères n’est pas reproduit ici — ce dépôt source ne porte aucune licence
et rien n’y précise à quelles conditions son texte peut être repris. Les énoncés se
lisent sur <https://rgaa5.accessibilite.numerique.gouv.fr/>. Ce tableau ne donne que ce
qui est propre à ce site : le statut de chaque critère et le constat qui le motive.

Statuts : **Conforme**, **Non conforme**, **Non applicable**, **À évaluer** — ce dernier
marquant ce qu’aucun outil disponible ici ne tranche, principalement ce qui demande un
lecteur d’écran ou un arbitrage éditorial. Un critère « à évaluer » n’est pas un critère
conforme.

## Compte

| Statut | Nombre |
| --- | ---: |
| Conforme | 68 |
| Non conforme | 0 |
| À évaluer | 0 |
| Non applicable | 58 |
| **Total** | **126** |

Critères applicables : **68** (58 non applicables).
Conformes parmi les applicables : **68/68**.

Relevé repris le 2026-12-29, après que la carte eut gagné les actionnaires des
titres : un carré par actionnaire, les traits qui le relient à ce qu’il détient,
une teinte par nature d’actionnaire, l’ouverture des publications de ses titres,
et sept réglages de rendu. Trois constats ne décrivaient plus la page et ont été
refaits — 1.4, 3.1 et 3.3 — et trois autres étendus : 7.3, 11.4 et 13.11. Deux
écarts ont été corrigés avant d’être consignés plutôt que déclarés conformes :
un rendu retirait le nom des nœuds secondaires pour ne le rendre qu’au survol,
ce que 1.4 et 3.1 interdisent ici, et l’estompage des liens était écrit en
opt-out alors que la maison déclare le mouvement en opt-in. Ce que la carte
offrait au seul pointeur — ouvrir les publications des titres d’un actionnaire —
s’obtient désormais au clavier dans un tableau, sans quoi 13.11 serait tombé.

13.11 et 13.13 sont de nouveau applicables : la carte de la revue de l’année
se manipule au glissement — chaque nœud se tire pour réarranger le dessin. Ils
l’avaient cessé quand la constellation a été retirée ; une grille qui les
laisserait non applicables décrirait un site qui n’a plus cours. 13.9 reste
applicable : la revue de l’année anime la croissance des barres au moment où
elles sont révélées, et l’apparition des nœuds de la carte.

Chaque critère applicable est tranché : il ne reste aucun « à évaluer ». Le taux
seul ne décide pas de l’état déclaré — une non-conformité bloquante suffit à
imposer « non conforme », quel que soit le pourcentage.

Le 2026-12-29, le dépliant « Qui détient quoi » posé sous la carte a été retiré
sur demande. Il tenait 13.11 et 13.13 à lui seul, qui sont donc repassés non
conformes le temps d’un commit, puis rétablis en portant la même liste dans
l’onglet « Mots-clefs », où siège déjà l’équivalent textuel sur lequel ces deux
critères reposent. Ce n’est pas la place qui comptait, c’est qu’un chemin sans
pointeur existe.


## Thème 1 — Images

| Critère | Statut | Constat |
| --- | --- | --- |
| **1.1** | Conforme | 20 icônes SVG en aria-hidden, 3 avatars en alt="" — le nom du média est adjacent en texte. Vérifié par axe et par relevé du DOM. |
| **1.2** | Conforme | Logo (aria-label), badge Google Play, logo Netlify : tous nommés. Aucune image sans attribut alt. |
| **1.3** | Conforme | Jugement : « Disponible sur Google Play », « Netlify », « Logo Revue de presse » décrivent bien la fonction. |
| **1.4** | Conforme | La revue de l’année dessine une carte des sujets : un graphe de 60 régions, onze familles, dessiné en SVG, et depuis peu les actionnaires des titres. Le dessin porte aria-hidden et ne prétend donc pas se décrire lui-même ; la légende du figure dit en toutes lettres où les mêmes régions se lisent en tableau (onglet « Mots-clefs »), avec leurs mots-clefs et leurs comptes, et un tableau « Qui détient quoi » placé sous la carte reprend chaque actionnaire, sa nature en toutes lettres, les titres qu’il détient et un bouton qui en ouvre les publications. Chaque nœud porte en outre son nom en texte, affiché sans survol : le rendu « étiquettes choisies » atténue les noms secondaires à 0,7 d’opacité, il ne les retire pas et n’en réserve aucun au survol. |
| **1.5** | Non applicable | Aucune image-test ni CAPTCHA. |
| **1.6** | Non applicable | Aucune image texte : le logo est un SVG décoratif doublé du nom en texte. |
| **1.7** | Conforme | Une seule légende d’image sur le site : celle de la carte des sujets. Elle est reliée à son figure (aria-labelledby), elle dit ce que la carte montre et sur combien de publications, et elle renvoie au tableau qui porte les mêmes données. |

## Thème 2 — Cadres

| Critère | Statut | Constat |
| --- | --- | --- |
| **2.1** | Non applicable | Aucune iframe sur les 9 vues relevées. |
| **2.2** | Non applicable | Voir 2.1. |

## Thème 3 — Couleurs

| Critère | Statut | Constat |
| --- | --- | --- |
| **3.1** | Conforme | Les liens de texte courant sont soulignés (vérifié sur les 7 pages). Les états sélectionnés ajoutent aria-current au changement de couleur. La carte des sujets peint onze familles d’une teinte chacune, mais la couleur n’y porte rien seule : chaque nœud est nommé en texte sans survol, le panneau de lecture nomme la famille, et le même découpage se lit en tableau dans l’onglet « Mots-clefs ». Les traits qui relient un actionnaire à ses titres sont peints d’une teinte par nature d’actionnaire ; cette nature se lit aussi en toutes lettres, dans l’infobulle du trait, dans la légende de la carte et dans la colonne « Nature » du tableau « Qui détient quoi ». La teinte par volume double une taille de nœud qui dit déjà la même chose. |
| **3.2** | Conforme | Chaque paire réellement peinte est calculée dans contrast.test.ts ; seuil 4.5:1 atteint. |
| **3.3** | Conforme | Anneaux de focus, bordures de contrôle et accents : seuil 3:1 atteint, même test, qui balaie aussi les onze teintes de famille de la carte des sujets — déclarées hors des jetons, elles échappaient au relevé (la plus serrée atteint 3,06:1 sur le fond de la revue). Le bouton qui élargit la carte ne compte pas sur sa bordure pour être reconnu : il porte son intitulé en texte. Le même test balaie depuis les sept teintes d’actionnaire (la plus serrée atteint 3,3:1) et les cinq pas de la teinte par volume, dont il vérifie aussi qu’ils se distinguent l’un de l’autre — deux d’entre eux ne différaient que de 1,29:1 et ont été écartés. |

## Thème 4 — Multimédia

| Critère | Statut | Constat |
| --- | --- | --- |
| **4.1** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.2** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.3** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.4** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.5** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.6** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.7** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.8** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.9** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.10** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.11** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.12** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.13** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.14** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.15** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.16** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.17** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |
| **4.18** | Non applicable | Le site ne sert aucun média temporel ni non temporel. |

## Thème 5 — Tableaux

| Critère | Statut | Constat |
| --- | --- | --- |
| **5.1** | Non applicable | Le calendrier n’est pas un tableau complexe : un seul niveau d’en-têtes. |
| **5.2** | Non applicable | Voir 5.1. |
| **5.3** | Conforme | <caption> ajouté au calendrier. |
| **5.4** | Conforme | La légende nomme le mois affiché (« Décembre 2026 »). |
| **5.5** | Conforme | 7 <th> tous porteurs de scope, relevé sur chaque page. |
| **5.6** | Conforme | Un seul niveau d’en-têtes de colonne, scope="col" suffit. |
| **5.7** | Non applicable | Aucun tableau de mise en forme. |
| **5.8** | Non applicable | Voir 5.7. |

## Thème 6 — Liens

| Critère | Statut | Constat |
| --- | --- | --- |
| **6.1** | Conforme | axe (link-name) passe sur les 13 routes, dans les deux mises en page. |
| **6.2** | Conforme | Relevé sur la page du jour : 35 liens, 35 noms distincts, aucun nom menant à deux destinations. Les jours du calendrier n’annoncent qu’un chiffre, mais le contexte le complète — la légende nomme le mois et l’en-tête de colonne le jour de la semaine. Le lien Play Store tient son nom de l’alternative de son image. |

## Thème 7 — Scripts et composants d’interfaces

| Critère | Statut | Constat |
| --- | --- | --- |
| **7.1** | Conforme | Les rôles mensongers ont été retirés : plus de role="grid"/"gridcell" ni de listbox sans navigation par flèches. Les dialogues et la région complémentaire sont nommés. |
| **7.2** | Conforme | Le repli n’efface plus la page et le contenu est rendu par le serveur. Tout se lit sans JavaScript, et tout se parcourt : les jours du calendrier et les items du sélecteur de listes sont des liens, et l’inscription à la lettre est un envoi de formulaire que le navigateur fait seul. Là où la mise en page mobile place le calendrier et le sélecteur derrière un panneau qu’un script ouvre, le plan du site donne les mêmes adresses en clair. L’avertissement précède le contenu au lieu de le recouvrir. |
| **7.3** | Conforme | Parcours complet de l’ordre de tabulation sur 9 routes : tout composant est atteint et actionnable. Refait après l’ajout des réglages de rendu, du tableau « Qui détient quoi » et des liens vers les pages d’actionnaire : les sept cases, le dépliant, les quatorze boutons d’ouverture et les liens sont tous atteints au clavier, et aucun élément focusable n’est sans nom. |
| **7.4** | Conforme | Les changements de vue passent par de vrais liens ; aucun changement de contexte automatique. |
| **7.5** | Conforme | Le message d’indisponibilité du service utilise role="status", ce que demande le test 1 pour l’état de l’application ; les erreurs de champ utilisent role="alert", ce que demande le test 2. |

## Thème 8 — Éléments obligatoires

| Critère | Statut | Constat |
| --- | --- | --- |
| **8.1** | Conforme | lang="fr" sur <html>. |
| **8.2** | Conforme | Le contenu rédactionnel est en français. |
| **8.3** | Non applicable | Relevé sur 197 publications réparties sur vingt journées couvrant toute l’archive : aucun passage en langue étrangère, ni entier ni inséré. Le site suit des comptes de médias français, donc aucun changement de langue ne survient. La carte porte lang dès que la source en déclare une, pour le jour où cela changerait. |
| **8.4** | Non applicable | Aucun changement de langue (voir 8.3). |
| **8.5** | Conforme | Titre sur chaque route, depuis page-meta-text.ts. |
| **8.6** | Conforme | Chaque titre nomme la page et le site. |
| **8.7** | Non applicable | Aucun contenu en sens de lecture inverse. |

## Thème 9 — Structuration de l’information

| Critère | Statut | Constat |
| --- | --- | --- |
| **9.1** | Conforme | Un seul h1 rendu par page dans chacun des deux états (JS actif / inactif), et aucun saut de niveau sur les 9 vues relevées. |
| **9.2** | Conforme | header, nav nommé, main, aside complémentaire unique et nommé, footer. |
| **9.3** | Conforme | ul/ol/li corrects ; les listes de classements sont redevenues de vraies listes de boutons. |
| **9.4** | Conforme | Les citations courtes reprises dans les brèves sont balisées : le texte est découpé avant rendu et chaque passage entre guillemets d’au moins quatre mots devient un élément q, les guillemets étant alors rendus par la feuille de style pour ne pas être doublés. Les passages plus courts sont laissés tels quels : « Le Canard » est un titre de presse, pas une citation, et le balisage aurait affirmé le contraire. Aucun bloc de citation sur le site. |
| **9.5** | Conforme | Aucune balise structurante détournée à des fins de présentation. |

## Thème 10 — Présentation de l’information

| Critère | Statut | Constat |
| --- | --- | --- |
| **10.1** | Conforme | Toute la présentation passe par des feuilles de styles ; aucun style en ligne. |
| **10.2** | Conforme | Aucun contenu visible perdu lorsque les styles sont désactivés. |
| **10.3** | Conforme | 47 éléments atteignables au clavier sur la page du jour, aucune inversion entre l’ordre du DOM et l’ordre visuel. |
| **10.4** | Conforme | Texte porté à 200 % sans perte : test dédié dans accessibility.spec.ts. |
| **10.5** | Conforme | Chaque arrêt de tabulation porte un indicateur visible, vérifié sur 9 routes. |
| **10.6** | Conforme | Corrigé : le dock fixe masquait entièrement les éléments prenant le focus en bas de fenêtre sur mobile. |
| **10.7** | Conforme | Les seules déclarations de couleur sans fond portent sur .rdp-icon, qui ne contient pas de texte ; la seule déclaration de fond sans couleur porte sur html et body, qui fixent la couleur du texte par ailleurs. |
| **10.8** | Conforme | Contenus masqués et décoratifs ignorés : aria-hidden sur les icônes, lien d’évitement hors écran jusqu’au focus. |
| **10.9** | Conforme | Aucune information portée uniquement par la forme, la taille ou la position. |
| **10.10** | Non applicable | Voir 10.9. |
| **10.11** | Conforme | 320 px sans double défilement : test dédié. |
| **10.12** | Conforme | Espacements redéfinis selon WCAG (interligne 1,5, lettres 0,12em, mots 0,16em, paragraphes 2em) : 82 éléments porteurs de texte, aucun tronqué. |
| **10.13** | Conforme | 24 px minimum : axe (target-size) passe, après élargissement des liens de pied de page. |

## Thème 11 — Formulaires

| Critère | Statut | Constat |
| --- | --- | --- |
| **11.1** | Conforme | Étiquette visible et nom accessible sur chaque champ. |
| **11.2** | Conforme | « Votre adresse e-mail » nomme bien ce qui est attendu. |
| **11.3** | Conforme | Étiquette accolée au champ. |
| **11.4** | Conforme | Les cases de choix de liste sont dans un fieldset, et les sept cases de réglage du rendu de la carte dans le leur. |
| **11.5** | Conforme | Le fieldset porte une legend. |
| **11.6** | Conforme | La légende nomme le choix proposé : « Rendu » pour les réglages de la carte. |
| **11.7** | Non applicable | Aucune liste de choix à regrouper (pas de select à optgroup). |
| **11.8** | Conforme | Chaque bouton a un intitulé visible et un nom accessible. |
| **11.9** | Conforme | Corrigé : les pastilles du calendrier affichaient une date et répondaient à un autre nom. Le nom accessible reprend désormais le texte visible. |
| **11.10** | Conforme | Corrigé : une mention générale « Tous les champs sont obligatoires. » précède les champs, visible et restituée. |
| **11.11** | Conforme | type="email" porte le format attendu. |
| **11.12** | Conforme | autocomplete="email". |
| **11.13** | Non applicable | Formulaire en une étape : aucune information n’est redemandée. |
| **11.14** | Conforme | aria-invalid et aria-describedby relient le message d’erreur à son champ ; le message porte role="alert". |
| **11.15** | Non applicable | Aucune erreur de saisie à accompagner : le seul message est un état de disponibilité du service, et type="email" laisse le contrôle de format au navigateur. |
| **11.16** | Non applicable | Aucun formulaire à conséquence juridique ou financière, ni test ou examen. |

## Thème 12 — Navigation

| Critère | Statut | Constat |
| --- | --- | --- |
| **12.1** | Conforme | Corrigé : /plan-du-site s’ajoute au menu de pied de page, ce qui fait deux systèmes sur les trois que le critère propose. |
| **12.2** | Conforme | En-tête, barre latérale et pied de page au même endroit sur toutes les vues. |
| **12.3** | Conforme | Le lien « Nous contacter » occupe la même place dans le pied de page de chaque vue. |
| **12.4** | Conforme | Le plan nomme les publications du jour, l’archive datée et ses trois listes, les pages à propos et les mentions. |
| **12.5** | Conforme | Lien d’évitement ajouté, premier arrêt de tabulation, déplace réellement le focus. |
| **12.6** | Conforme | Les régions sont nommées et atteignables ; le lien d’évitement contourne l’en-tête et la barre latérale. |
| **12.7** | Conforme | L’ordre de tabulation suit l’ordre du DOM, qui suit l’ordre visuel, vérifié sur 9 routes. |
| **12.8** | Conforme | Aucun piège au clavier : l’ordre de chaque route se parcourt jusqu’au bout et en ressort. |
| **12.9** | Non applicable | Aucun raccourci à touche unique (aucun accesskey, aucun gestionnaire de touche isolée). |
| **12.10** | Conforme | Les composants de même fonction sont le même composant, par construction. |

## Thème 13 — Consultation

| Critère | Statut | Constat |
| --- | --- | --- |
| **13.1** | Non applicable | Aucune limite de temps. |
| **13.2** | Conforme | Les liens en target="_blank" s’ouvrent sur un clic : le critère ne vise que les ouvertures sans action. S’y ajoutent la source des données d’actionnariat et, pour vingt-sept actionnaires sur quarante-cinq, la page qui les décrit. |
| **13.3** | Non applicable | Aucun document bureautique en téléchargement. |
| **13.4** | Non applicable | Voir 13.3. |
| **13.5** | Non applicable | Aucune fonctionnalité de conversion de document. |
| **13.6** | Conforme | Les flèches et mains pointées, qui tiennent lieu de « voir le lien » et ne disent rien que la phrase et le lien ne disent déjà, portent aria-hidden="true". Les autres émojis sont laissés à la restitution : leur nom est annoncé par les technologies d’assistance, ce qui est la seconde condition du test, et une alternative inventée ici ne serait pas celle de l’auteur. |
| **13.7** | Non applicable | Aucune alternative à évaluer, puisqu’il n’en existe pas (voir 13.6). |
| **13.8** | Non applicable | Aucun effet de flash ni changement brusque de luminosité. |
| **13.9** | Conforme | La revue de l’année anime la croissance des deux barres quand le lecteur découvre la réponse. Rien ne démarre tout seul : le mouvement ne répond qu’à une action, dure moins d’une seconde, ne se répète pas et n’accompagne aucun autre contenu à lire. Il n’y a donc rien à suspendre au sens du critère, et l’animation est déclarée en opt-in sous `prefers-reduced-motion: no-preference` plutôt que posée puis annulée — y compris l’estompage des liens non survolés, écrit d’abord en opt-out puis repris sur ce modèle. Rien ne clignote. |
| **13.10** | Conforme | Consultable dans les deux orientations ; aucune contrainte d’orientation. |
| **13.11** | Conforme | Le seul geste au tracé du site est le glissement d’un nœud sur la carte de la revue de l’année, actionnaires compris, et aucune fonctionnalité n’en dépend : le dessin est `aria-hidden`, il ne fait que figurer un tableau placé à côté de lui, et tout ce qu’il montre — sujets, familles, titres portés, effectifs, évolutions, et désormais les actionnaires et les publications des titres qu’ils détiennent — se lit et s’ouvre dans ce tableau au clavier seul. L’ouverture par actionnaire, qui n’existait d’abord qu’au clic sur un carré, a son bouton dans l’onglet « Mots-clefs », sous « Qui détient quoi » : même liste, même nature en toutes lettres, même ouverture. Le glissement réarrange la figure, il ne produit ni information ni action qu’on ne puisse obtenir autrement. |
| **13.12** | Non applicable | Aucune action simultanée. |
| **13.13** | Conforme | La carte de la revue de l’année se déplace au glissement, et cette manipulation est une commodité, pas un chemin : rien ne s’obtient en tirant un nœud qui ne s’obtienne sans pointeur dans le tableau équivalent, l’ouverture des publications d’un actionnaire comprise. Le carré d’un actionnaire se tire comme les autres nœuds depuis qu’il est un corps de la simulation, ce qui ne change pas ce constat. |
| **13.14** | Conforme | Les actions se déclenchent au clic (et non au contact initial), donc annulables. |
| **13.15** | Non applicable | Aucune fonctionnalité liée au mouvement de l’appareil. |
| **13.16** | Non applicable | Aucune répétition de touches. |
| **13.17** | Non applicable | Aucun clavier virtuel ni composant à bascule verrouillable. |
| **13.18** | Conforme | Aucune taille de police fixée en pixels sur la racine, donc les réglages de police de la personne utilisatrice s’appliquent ; rien ne neutralise forced-color-adjust, donc les réglages de couleurs et de contrastes passent ; le seul mouvement de la page répond à une action et ne dure pas, donc il n’y a rien à suspendre. |

## Thème 14 — Documentation et fonctionnalités d’accessibilité

| Critère | Statut | Constat |
| --- | --- | --- |
| **14.1** | Conforme | /accessibilite réunit les quatre tests : description des fonctionnalités, guide d’utilisation, liste des non-conformités et contact. |
| **14.2** | Non applicable | Aucune fonctionnalité d’accessibilité à activer : tout est actif par défaut. |

## Thème 15 — Outils d’édition

| Critère | Statut | Constat |
| --- | --- | --- |
| **15.1** | Non applicable | Le site ne propose aucun outil d’édition. |
| **15.2** | Non applicable | Le site ne propose aucun outil d’édition. |
| **15.3** | Non applicable | Le site ne propose aucun outil d’édition. |
| **15.4** | Non applicable | Le site ne propose aucun outil d’édition. |
| **15.5** | Non applicable | Le site ne propose aucun outil d’édition. |

## Thème 16 — Authentification et captcha

| Critère | Statut | Constat |
| --- | --- | --- |
| **16.1** | Non applicable | Aucune authentification ni CAPTCHA sur le site public. |
| **16.2** | Non applicable | Aucune authentification ni CAPTCHA sur le site public. |
| **16.3** | Non applicable | Aucune authentification ni CAPTCHA sur le site public. |
| **16.4** | Non applicable | Aucune authentification ni CAPTCHA sur le site public. |

## Thème 17 — Communication en temps réel

| Critère | Statut | Constat |
| --- | --- | --- |
| **17.1** | Non applicable | Aucune communication orale en direct. |
