# Les masters de droit : exploitation de Masters-stats-api avec fetch et echarts

![Diagramme de composant de l'application web](./documentation/componentDiagram.png "Diagramme de composant de l'application web")

__Diagramme de composants de l'application web__

## Prérequis :

_Si vous récupérez ce projet depuis un dépôt GIT :_

- node.js ≥ 22
- un serveur HTTP ou un live serveur d'IDE

_Si vous récupérez ce projet depuis une archive zip :_

- un serveur HTTP ou un _live server_ d'IDE

## Mise en oeuvre :

_Si vous récupérez ce projet depuis un dépôt GIT :_

- installez les dépendances avec npm: `npm install`
- accès à la page index.html depuis votre serveur HTTP (ou votre _live server_)

_Si vous récupérez ce projet depuis une archive zip :_

- accès à la page index.html depuis votre serveur HTTP (ou votre _live server_)

## Composants

L'application reprend l'organisation de la démonstration : ses composants sont répartis sur 5 fichiers : network.js, storage.js, visDataPreprocessor.js, visualisations.js et main.js.

Les méthodes préfixées avec un plus "+" sont "publiques", exposées par l'interface modélisée dans le schéma par un rond, et dans le code via l'objet global MAINAPP rattaché à window. Chaque script crée cet objet s'il n'existe pas déjà puis y attache son interface (network, storage, vizDataPreprocessor, viz).

Le composant "REST API" représente l'API REST distante d'accès aux données.

L'application ne s'intéresse qu'aux masters de droit. Le périmètre est fixé par des constantes au début de main.js : SECTEURS_RETENUS (secteurs disciplinaires 36, 37 et 61), DISCIPLINE_DROIT (discipline 1) et INS_DISC_RETENUES (disciplines d'insertion disc01 et disc02).

## Gestion des requêtes REST, dans network.js

Ce composant est responsable de l'accès au réseau pour exploiter l'API REST. Il contient des fonctions "privées" qui récupèrent chacune une liste d'entités et la transforment en dictionnaire par identifiant : _loadAcademies_, _loadSecteurDisciplinaires_, _loadEtablissements_ et _loadMentions_.

Il offre trois fonctions publiques :
- _loadEntities_ récupère sous forme de dictionnaires d'entités par id les académies, les régions, les secteurs disciplinaires, les disciplines, les établissements (par uai) et les mentions.
- _loadFormations_ récupère les formations d'un secteur disciplinaire.
- _requestStats_ effectue une requête de récupération de statistiques d'après des filtres et des paramètres de retour.

## Cache local des données, dans storage.js

Ce composant est responsable du stockage en mémoire des données de l'application web. C'est un système de stockage clé-valeur qui permet de stocker n'importe quelle structure de données associée à une clé. Dans son implémentation actuelle, le stockage est un simple objet en mémoire vive, donc perdu au rechargement de la page (ou à la fermeture de celle-ci).

Les données sont chargées une seule fois au démarrage. Lorsque l'utilisateur change un filtre, aucune nouvelle requête n'est faite : tout est recalculé à partir des données stockées. Les choix de l'utilisateur sont eux aussi stockés, sous la clé "filtres".

## Data viz preprocessor, dans visDataPreprocessor.js

Ce composant permet de préparer les données en vue de leur affichage. L'API ne fournissant que des nombres (candidats, propositions, places...), c'est lui qui calcule les indicateurs de notre référentiel de données (taux d'accès, pourcentage d'admises, taux d'emploi stable...). Il offre les fonctions publiques suivantes :
- _listerSessions_, pour obtenir les années de collecte disponibles ;
- _insertionParEtablissement_, pour garder la statistique d'insertion la plus récente de chaque établissement ;
- _calculerIndicateursFormations_, pour associer à chaque formation son établissement, son académie, sa mention et ses statistiques, et calculer ses indicateurs ;
- _filtrerFormations_, pour filtrer les formations par recherche de texte, mention et ville ;
- _trierFormations_, pour trier les formations par taux d'accès, taux d'emploi stable ou nombre de places ;
- _calculerIndicateursCles_, pour calculer les indicateurs de la sélection affichée.

## Composants d'affichage, dans visualisations.js

En cours de développement. Ce fichier regroupera, sur le modèle de la démonstration, les fonctions de création et de mise à jour des composants d'affichage : sélection de la mention et de la session, tri, liste des formations, indicateurs clés, rappel des filtres actifs, carte des académies, taux d'accès, indicateur de chargement et affichage d'une erreur.

## Filtrage des données affichées, dans main.js

Ce composant particulier n'offre pas d'interface de fonctions publiques, mais le point d'entrée de l'application. Sa fonction _main()_ est la première exécutée, responsable de
1. la récupération des entités via le composant __Gestion des requêtes REST__ et leur stockage via le composant __Cache local des données__,
2. la sélection des mentions de droit par sa fonction "privée" _filtrerMentionsDroit()_,
3. la récupération des formations de droit et des établissements qui en proposent par sa fonction "privée" _chargerFormationsEtEtablissementsDroit()_,
4. en parallèle, la récupération des statistiques de candidature et d'insertion professionnelle par sa fonction "privée" _chargerStatsDroit()_,
5. la mise en place des filtres par défaut puis le calcul des formations à afficher par sa fonction "privée" _mettreAJourDonnees()_, qui s'appuie sur les composants __Cache local des données__ et __Data viz preprocessor__.

Par la suite, chaque action de l'utilisateur modifiera les filtres stockés puis invoquera _mettreAJourDonnees()_ et la mise à jour de l'affichage.

# Notes :

- Pour les statistiques d'insertion professionnelle, le filtre par secteur disciplinaire de l'API ne renvoie pas les bonnes données (les secteurs y sont repérés par leur position dans la liste et non par leur identifiant). Nous filtrons donc l'insertion par discipline, puis ne gardons que les disciplines d'insertion disc01 et disc02.
- L'API ne fournit pas de taux d'insertion. Nous utilisons à la place le taux d'emploi stable (part des emplois stables parmi les diplômés en emploi).
- Les statistiques d'insertion sont données par établissement et non par formation : toutes les formations d'un même établissement ont donc le même taux d'emploi stable.
- Beaucoup de taux d'emploi stable sont absents dans les données. Ils sont affichés "n.c.".
- Les données de candidature ne contiennent pour l'instant qu'une seule session (2023).
- Le champ `alternance` de l'API vaut `true` pour toutes les formations de droit (vérifié avec RESTED sur les secteurs 36, 37 et 61) : le filtre et les badges d'alternance ont été retirés de la v1.