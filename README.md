# MAPSTER : documentation administrateur

Ce document s'adresse à la personne qui installe, met en ligne ou maintient l'application MAPSTER.

1. [Présentation](#1-présentation)
2. [Présentation technique](#2-présentation-technique)
3. [Guide de déploiement](#3-guide-de-déploiement)
4. [Maintenance et dépannage](#4-maintenance-et-dépannage)
5. [Limites connues](#5-limites-connues)

## 1. Présentation

MAPSTER aide les étudiants de licence à explorer les masters publics de droit et de science politique en France : où ils sont, combien ils ont de places, s'ils sont sélectifs et ce que deviennent leurs diplômés.

Le projet a été réalisé pour la SAE 301-303 du BUT MMI (IUT de Laval, Le Mans Université, 2026) par le groupe 2 : Josse Beurton, Choua Choua-Barkaï, Alina Hell et Kostiantyn Shevchenko.

### Ce que permet l'application

- **Rechercher** un master par mot (« pénal », « Lyon »…), sans tenir compte des accents ni des majuscules.
- **Filtrer** par mention, par ville et par session, et **trier** par taux d'accès, emploi stable ou nombre de places.
- **Voir les masters sur une carte** : une bulle par ville. Un clic sur une bulle filtre la liste, un deuxième clic retire le filtre.
- **Suivre les indicateurs clés** (masters, places, candidats, admis, taux d'accès, emploi stable), recalculés à chaque filtre.
- **Ouvrir la fiche d'un master** avec la flèche de sa carte. Ses graphiques comparent le master à la moyenne des masters de droit (« moy. droit »).
- **Lire la page À propos** : définition de chaque chiffre, sources et limites.

### D'où viennent les données

Deux jeux de données ouverts de data.gouv.fr : les candidatures en master et l'insertion professionnelle des diplômés. L'application les lit à travers l'API **masters-stats** de Le Mans Université. En décembre 2026, elle affiche 990 masters pour la session 2023.

## 2. Présentation technique

### Vue d'ensemble

MAPSTER est un **site statique** : du HTML, du CSS et du JavaScript exécutés par le navigateur. Il n'y a ni serveur applicatif, ni base de données, ni compte utilisateur, ni clé d'API, ni étape de compilation.

| Élément | Choix |
|---|---|
| Langages | HTML, CSS, JavaScript sans framework |
| Graphiques et carte | ECharts 5.5.1, seule dépendance, installée avec npm |
| Données | API REST masters-stats, appelée directement par le navigateur |
| Fond de carte | `data/franceRegions.json` (GeoJSON, 1,3 Mo), fourni avec le projet |
| Polices | Climate Crisis, Onest et JetBrains Mono, fournies avec le projet |

### Organisation des fichiers

```text
index.html                  page unique : Explorer, À propos et fiche master
styles/main.css             mise en forme, ordinateur et mobile
scripts/
  network.js                appels à l'API et lecture du fond de carte
  storage.js                données gardées en mémoire (clé -> valeur)
  visDataPreprocessor.js    calculs, filtres, tri, mise en forme des données
  visualisations.js         graphiques, carte et éléments de la page
  main.js                   point d'entrée : relie les autres scripts
data/franceRegions.json     régions de France pour la carte
fonts/ images/              polices, logos et personnages
documentation/              diagramme et version PDF de ce document
```

Chaque script ajoute ses fonctions à un objet commun, `window.MAINAPP`. C'est `main.js` qui appelle les autres et fait circuler les données entre eux.

### Architecture

En vert, ce que l'utilisateur voit ; en bleu, la logique de l'application ; en gris, les sources de données.

![Diagramme de composants de l'application](documentation/diagramme_composants_masters_v2.png)

**Au démarrage**, `main.js` :

1. crée les graphiques vides et affiche « Chargement des masters… » ;
2. lance en parallèle les appels à l'API et la lecture du fond de carte ;
3. range les données en mémoire, calcule les indicateurs et affiche la page.

**À chaque action** (recherche, filtre, clic sur la carte…), `main.js` enregistre le nouveau filtre, refait les calculs et met à jour l'affichage. L'API n'est pas rappelée : tout est déjà en mémoire. Rien n'est enregistré dans le navigateur, donc un rechargement de la page relit les données et remet les filtres à zéro.

### Appels à l'API

Adresse de base : `https://la-lab4ce.univ-lemans.fr/masters-stats/api/rest`

| Méthode | Chemin | Contenu récupéré |
|---|---|---|
| GET | `/academies` | académies et régions |
| GET | `/secteurs-disciplinaires` | secteurs et disciplines |
| GET | `/etablissements` | établissements |
| GET | `/mentions` | mentions de master |
| GET | `/formations?sdid=…&full-details=1` | formations d'un secteur, avec ville et position GPS (un appel par secteur : 36, 37 et 61) |
| POST | `/stats/search` | statistiques (deux appels : candidatures, puis insertion à 30 mois) |

L'API accepte les appels venant de n'importe quel nom de domaine (CORS) : il n'y a rien à déclarer pour mettre le site en ligne à une nouvelle adresse.

### Calcul des principaux chiffres

| Chiffre | Calcul |
|---|---|
| Taux d'accès d'un master | propositions / candidats |
| Taux d'accès en haut de la page | total des propositions / total des candidats, sur les masters affichés |
| Taux d'accès « moy. droit » de la fiche | moyenne des taux de tous les masters de la session, sans tenir compte des filtres |
| Part de femmes | femmes admises / total des admis |
| Emploi stable | donné par l'API pour chaque établissement ; on garde l'enquête la plus récente |

**Les deux taux d'accès moyens sont différents, et c'est normal.** Exemple : le master A a 10 candidats et 5 propositions (50 %), le master B a 1 000 candidats et 100 propositions (10 %).

- En haut de la page : 105 / 1 010 = **10 %**. Le gros master compte beaucoup plus.
- Dans la fiche : (50 % + 10 %) / 2 = **30 %**. Chaque master compte pareil.

## 3. Guide de déploiement

### Ce qu'il faut

- **Pour préparer le site** : [Git](https://git-scm.com/) et [Node.js](https://nodejs.org/) (fourni avec `npm`). Le guide a été testé avec Node.js 24 et npm 11.
- **Pour l'héberger** : n'importe quel serveur web capable de servir des fichiers (Apache, Nginx, hébergement mutualisé…). Node.js n'est pas nécessaire sur ce serveur.
- **Pour l'utiliser** : un navigateur récent et un accès Internet à `la-lab4ce.univ-lemans.fr`.

Sous Windows, tapez les commandes ci-dessous dans **Git Bash**, installé avec Git.

### Étape 1 : récupérer et installer le projet

```bash
git clone https://github.com/Djangostudio/SAE-301-303.git
cd SAE-301-303
npm ci
```

`npm ci` installe la version exacte d'ECharts prévue par le projet, dans le dossier `node_modules`.

### Étape 2 : tester en local

```bash
npx http-server -c-1
```

Ouvrez ensuite `http://127.0.0.1:8080`. L'extension **Live Server** de VS Code convient aussi : clic droit sur `index.html`, puis « Open with Live Server ».

N'ouvrez pas `index.html` par un double-clic : le navigateur bloque alors la lecture du fond de carte, et la page affiche une erreur.

### Étape 3 : préparer les fichiers à mettre en ligne

Le site n'a besoin que d'un seul fichier de `node_modules`. Ces commandes rassemblent tout le nécessaire dans un dossier `dist` d'environ 9 Mo :

```bash
rm -rf dist
mkdir -p dist/node_modules/echarts/dist
cp -r index.html data fonts images scripts styles dist/
cp node_modules/echarts/dist/echarts.js dist/node_modules/echarts/dist/
```

### Étape 4 : mettre en ligne

Copiez le **contenu** du dossier `dist` dans le dossier public du serveur (souvent `www`, `htdocs` ou `public_html`), par FTP, SFTP ou avec l'outil de l'hébergeur.

- Le site fonctionne à la racine d'un domaine ou dans un sous-dossier, car tous ses chemins sont relatifs.
- Vérifiez que `node_modules/echarts/dist/echarts.js` a bien été envoyé : certains outils ignorent les dossiers `node_modules`.
- Si le serveur impose une politique de sécurité du contenu (CSP), autorisez `https://la-lab4ce.univ-lemans.fr` dans `connect-src`.

**GitHub Pages** : publier la branche telle quelle ne suffit pas, car `node_modules` et `dist` ne sont pas dans le dépôt Git. Il faut publier le contenu de `dist`.

### Étape 5 : vérifier

1. La page affiche un nombre de masters et une liste.
2. La carte montre des bulles, y compris en outre-mer (à gauche de la métropole).
3. Un clic sur une bulle filtre la liste.
4. La flèche d'un master ouvre sa fiche, avec les graphiques et les personnages.
5. La console du navigateur (F12) n'affiche pas d'erreur.

## 4. Maintenance et dépannage

### Mettre le site à jour

```bash
git pull
npm ci
```

Refaites ensuite les étapes 3 à 5. Si l'ancienne version reste affichée, videz le cache du navigateur (Ctrl + F5).

Les **données** n'ont pas besoin de mise à jour : elles sont relues dans l'API à chaque ouverture de la page. Une nouvelle session ajoutée à l'API apparaît toute seule dans les filtres.

### Réglages dans le code

| Besoin | Où |
|---|---|
| Changer l'adresse de l'API | `BASE_API_URL` dans `scripts/network.js` |
| Changer le nombre de masters affichés par page | `NB_PAR_PAGE` dans `scripts/main.js`, et le texte du bouton dans `index.html` |
| Changer de discipline | `SECTEURS_RETENUS`, `DISCIPLINE_DROIT` et `INS_DISC_RETENUES` dans `scripts/main.js`, et les textes de `index.html` |
| Changer les couleurs des barres | `COULEURS_PERSONNAGE` dans `scripts/visualisations.js` |

### Problèmes courants

| Symptôme | Cause probable | Solution |
|---|---|---|
| « Impossible de charger les données » | pas d'Internet, API en panne, ou page ouverte par un double-clic | ouvrir la page avec un serveur web, vérifier que l'[API répond](https://la-lab4ce.univ-lemans.fr/masters-stats/api/rest/academies), puis cliquer sur « Réessayer » |
| La page reste sur « Chargement des masters… » et la console indique `echarts is not defined` | le fichier ECharts est absent | en local, lancer `npm ci` ; en ligne, renvoyer `node_modules/echarts/dist/echarts.js` |
| Erreur 404 sur `franceRegions.json` | le dossier `data` n'a pas été envoyé | l'envoyer sur le serveur |

### Sécurité

En décembre 2026, `npm audit` signale une faille XSS de niveau modéré dans ECharts avant la version 6.1.0 ([GHSA-fgmj-fm8m-jvvx](https://github.com/advisories/GHSA-fgmj-fm8m-jvvx)). Elle touche les graphiques de type `lines`, que MAPSTER n'utilise pas : **le site n'est pas concerné**, et l'alerte affichée par `npm ci` ne bloque pas l'installation.

N'utilisez pas `npm audit fix --force` sans tests : la commande installe ECharts 6, une version majeure, et il faudrait revérifier la carte et tous les graphiques.

## 5. Limites connues

- **Dépendance à l'API** : si elle est indisponible, le site ne peut rien afficher.
- **Emploi stable** : l'API ne fournit pas de taux d'insertion. Le site affiche la part d'emplois stables 30 mois après le diplôme, donnée par établissement et non par master, et souvent absente (« n.c. »).
- **Insertion par secteur** : ce filtre de l'API ne fonctionne pas. Le site filtre par discipline à la place.
- **Alternance** : l'API indique « oui » pour toutes les formations de droit. L'information n'est donc pas affichée.
- **Masters absents de la carte** : 5 masters sont dans la liste mais pas sur la carte. Ceux de Nouméa (2) et de Fès (1) n'ont pas de position GPS, et ceux de Faa'a, en Polynésie (2), ont une position fausse. La Polynésie et la Nouvelle-Calédonie ne sont pas non plus sur le fond de carte.
- **Ville « Vers »** : l'API place par erreur 65 masters de Lyon, Caen et Nice dans cette ville. Ils apparaissent donc au mauvais endroit sur la carte et dans le filtre par ville.
