# MAPSTER : trouve ton master de droit

Application web qui aide les étudiants de licence à explorer les masters publics de droit et de science politique en France : places, taux d'accès, emploi stable des diplômés.

Les données viennent de l'API masters-stats de Le Mans Université (données ouvertes de data.gouv.fr).

## Lancer le projet

Il faut [Node.js](https://nodejs.org/) (pour `npm`) et une connexion Internet (les données sont chargées depuis l'API).

1. Récupérer le projet :
   ```bash
   git clone https://github.com/Djangostudio/SAE-301-303.git
   cd SAE-301-303
   ```
2. Installer la bibliothèque de graphiques (ECharts) :
   ```bash
   npm install
   ```
3. Ouvrir `index.html` avec un serveur local, par exemple l'extension **Live Server** de VS Code : clic droit sur `index.html`, puis « Open with Live Server ».

Si la page affiche « Impossible de charger les données », vérifiez la connexion Internet puis cliquez sur « Réessayer ».

## Utiliser l'application

**Explorer** (page d'accueil)
- **Rechercher** un master : tapez un mot (« pénal », « Lyon », « affaires »…) puis Entrée. Les accents et les majuscules sont ignorés.
- **Filtrer** par mention, par ville et par session.
- **Trier** la liste par taux d'accès, emploi stable ou nombre de places.
- Les **indicateurs clés** (masters, places, candidats, admis, taux d'accès, emploi stable) se mettent à jour selon les filtres.
- **« Afficher 20 masters de plus »** allonge la liste.
- Si aucun master ne correspond, **« Réinitialiser les filtres »** remet tout à zéro.

**Fiche master** : cliquez sur la flèche d'une carte. La fiche montre les chiffres de candidature, le taux d'accès, la part de femmes parmi les admis et le taux d'emploi stable. Fermez-la avec × ou la touche Échap.

**À propos** (menu en haut) : la définition de chaque chiffre, les sources et les limites des données.

## Limites connues

- L'API ne fournit pas de taux d'insertion : nous affichons la part d'emplois stables, 30 mois après le diplôme. Ce chiffre est donné par établissement, pas par master, et il est souvent absent (« n.c. »).
- Le filtre par secteur de l'API ne fonctionne pas pour l'insertion professionnelle : nous filtrons par discipline à la place.
- Le champ `alternance` de l'API vaut `true` pour toutes les formations de droit : l'alternance n'est donc pas affichée.

## Projet

SAE 301-303, BUT MMI, IUT de Laval - Le Mans Université, 2026.
Groupe 2 : Josse Beurton, Choua Choua-Barkaï, Alina Hell, Kostiantyn Shevchenko.
