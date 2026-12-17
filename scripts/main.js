/**
 * main.js : script "point d'entrée" de notre application web. S'appuie sur les fonctions proposées par les autres scritp et organise l'orchestration de l'application 
 */

// garantie de ne pas polluer l'espace de noms de notre environnement javascript par  l'encapsulation de tout notre script dans l'exécution d'une fonction anonyme
(function () {

    // Secteurs disciplinaires de droit retenus (GET /secteurs-disciplinaires) :
  // 36 Sciences juridiques, 37 Sciences politiques, 61 Pluridisciplinaire droit, sciences politiques
  const SECTEURS_RETENUS = [36, 37, 61];
  // Discipline "Droit, sciences politiques" (disciplineId des secteurs 36, 37, 61)
  const DISCIPLINE_DROIT = 1;
  // Disciplines d'insertion pro. de ces secteurs (champ insDiscId) : 36 -> disc02, 37 et 61 -> disc01
  const INS_DISC_RETENUES = ['disc01', 'disc02'];

  // Nombre de masters affichés au départ, puis ajoutés à chaque clic sur "Afficher plus"
  const NB_PAR_PAGE = 20;

  /**
   * Retourne les filtres par défaut : rien de filtré, tri par taux d'accès, aucune formation ouverte.
   * @param {number} session session à afficher
   */
  function filtresParDefaut(session) {
    return {
      session,
      recherche: '',            // texte tapé dans la barre de recherche
      mentionId: null,          // mention choisie (null = toutes)
      ville: null,              // ville choisie (null = toutes)
      tri: 'acces',
      formationId: null,        // formation ouverte dans la fiche (null = aucune)
      nbAffiches: NB_PAR_PAGE,  // nombre de masters affichés dans la liste
    };
  }

  /**
   * Remet tous les filtres à zéro, en gardant la session choisie
   */
  function reinitialiserFiltres() {
    const { storage } = window.MAINAPP;
    storage.set('filtres', filtresParDefaut(storage.get('filtres').session));
    mettreAJourDonnees();
    updateVisualisations();
  }

  /**
   * Charge les formations des secteurs de droit, puis ne garde dans le storage
   * que les établissements qui proposent au moins une de ces formations.
   */
  function chargerFormationsEtEtablissementsDroit() {
    const { network, storage } = window.MAINAPP;
    // Un GET /formations par secteur, en parallèle
    return Promise.all(SECTEURS_RETENUS.map((secDiscId) => network.loadFormations(secDiscId)))
      .then((formationsParSecteur) => {
        // 1. un seul tableau avec toutes les formations de droit
        const formationsDroit = formationsParSecteur.flat();
        storage.set('formationsDroit', formationsDroit);
        // 2. uai des établissements ayant au moins une formation de droit (Set = sans doublon)
        const uaiDroit = new Set(formationsDroit.map((f) => f.etabUai));
        // 3. on ne garde que ces établissements
        const tous = storage.get('etablissementsByUai');
        const etablissementsDroit = Object.fromEntries(
          Object.entries(tous).filter(([uai]) => uaiDroit.has(uai))
        );
        storage.set('etablissementsByUai', etablissementsDroit);
      });
  }

    /**
   * Ne garde que les mentions dont le secteur disciplinaire fait partie des secteurs de droit retenus.
   * Les mentions sont triées par ordre alphabétique pour l'affichage.
   */
  function filtrerMentionsDroit() {
    const { storage } = window.MAINAPP;
    const mentionsDroit = Object.values(storage.get('mentionsById'))
      .filter((mention) => SECTEURS_RETENUS.includes(mention.secDiscId))
      .sort((m1, m2) => m1.nom.localeCompare(m2.nom));
    storage.set('mentionsDroit', mentionsDroit);
  }

  /**
   * Charge les statistiques de droit en deux requêtes :
   *  - candidatures : filtre par secteur disciplinaire (fonctionne correctement)
   *  - insertion pro : filtre par discipline, car l'API se trompe sur les secteurs pour l'insertion,
   *    puis on ne garde que les disciplines d'insertion du droit
   * On range le résultat sous la même forme qu'avant : {candidatures, insertionsPro}
   */
  function chargerStatsDroit() {
    const { network, storage } = window.MAINAPP;

    const promesseCandidatures = network.requestStats(
      { secteurDisciplinaireIds: SECTEURS_RETENUS },
      { typeStats: 'candidatures', candidatureDetails: 'general' }
    );

    const promesseInsertions = network.requestStats(
      { disciplineIds: DISCIPLINE_DROIT, moisApresDiplome: 30 },
      { typeStats: 'insertionsPro', insertionProDetails: ['general', 'emplois'] }
    );

    return Promise.all([promesseCandidatures, promesseInsertions])
      .then(([statsCandidatures, statsInsertions]) => {
        const insertionsDroit = statsInsertions.insertionsPro
          .filter((stat) => INS_DISC_RETENUES.includes(stat.identifiants.insDiscId));
        storage.set('stats', {
          candidatures: statsCandidatures.candidatures,
          insertionsPro: insertionsDroit,
        });
      });
  }

  /**
   * Recalcule les formations affichées, les indicateurs clés et la fiche de la formation choisie
   * à partir des filtres du storage.
   * À appeler au démarrage, puis à chaque fois que l'utilisateur change un filtre.
   */
  function mettreAJourDonnees() {
    const { storage, vizDataPreprocessor: pre } = window.MAINAPP;
    const filtres = storage.get('filtres');

    // 1. indicateurs de toutes les formations de droit pour la session choisie
    const formations = pre.calculerIndicateursFormations(
      storage.get('formationsDroit'),
      storage.get('stats'),
      storage.get('etablissementsByUai'),
      storage.get('academiesById'),
      storage.get('mentionsById'),
      filtres.session);
    storage.set('formationsSession', formations);

    // 2. filtres, puis tri
    const formationsAffichees = pre.trierFormations(pre.filtrerFormations(formations, filtres), filtres.tri);
    storage.set('formationsAffichees', formationsAffichees);
    storage.set('indicateursCles', pre.calculerIndicateursCles(formationsAffichees));

    // Bulles de la carte : mêmes filtres que la liste (session, recherche, mention), SAUF la ville.
    // Sinon, cliquer sur une ville ferait disparaître toutes les autres bulles.
    const formationsCarte = pre.filtrerFormations(formations, { ...filtres, ville: null });
    storage.set('carte', pre.prepareDataForCarte(formationsCarte));

    // 3. moyennes de TOUS les masters de la session (pas seulement ceux filtrés) :
    // c'est le repère "moy. droit" auquel on compare la formation ouverte dans la fiche
    const moyennes = pre.calculerMoyennes(formations);
    storage.set('moyennes', moyennes);

    // 4. fiche de la formation choisie (null tant qu'aucune n'est choisie)
    const fiche = filtres.formationId === null
      ? null
      : pre.prepareDataForFiche(formations, filtres.formationId, moyennes);
    storage.set('fiche', fiche);
  }
  /**
   * Met à jour tout l'affichage à partir des données du storage
   */
  function updateVisualisations() {
    const { viz, storage } = window.MAINAPP;
    const filtres = storage.get('filtres');
    const formationsAffichees = storage.get('formationsAffichees');
    const mentionsById = storage.get('mentionsById');

    // Textes généraux, champs de filtre, indicateurs clés
    viz.updateTextesGeneraux(storage.get('formationsSession').length, storage.get('sessions'));
    viz.updateFiltres(storage.get('mentionsDroit'), storage.get('villes'), storage.get('sessions'), filtres);
    viz.updateIndicateursCles(storage.get('indicateursCles'));

    // Carte : les bulles, et la ville choisie (en marine)
    viz.updateCarte(storage.get('carte'), filtres.ville);

    // Liste des masters, ou état "aucun résultat"
    viz.updateEnteteResultats(formationsAffichees.length, filtres, mentionsById);
    if (formationsAffichees.length === 0) {
      viz.updateFiltresActifs(filtres, mentionsById);
      viz.afficherEtat('vide');
    } else {
      viz.updateListeMasters(formationsAffichees, filtres.nbAffiches);
      viz.afficherEtat('liste');
    }

    // Fiche master : textes et graphiques
    const fiche = storage.get('fiche');
    viz.updateFicheTextes(fiche, filtres.session);
    viz.updateAdmisFemmes(fiche ? fiche.admis : null);
    viz.updateBarre3D('tauxAcces', fiche ? fiche.barres[0] : null);
    viz.updateBarre3D('emploiStable', fiche ? fiche.barres[1] : null);
  }

  /**
   * Change un ou plusieurs filtres, puis recalcule les données et met à jour l'affichage.
   * @param {Object} changements ex. {ville: 'LYON'}
   * @param {boolean} revenirAuDebut si true, la liste repart à 20 masters (vrai pour tout nouveau filtre)
   */
  function changerFiltres(changements, revenirAuDebut = true) {
    const { storage } = window.MAINAPP;
    const filtres = storage.get('filtres');
    if (revenirAuDebut) {
      filtres.nbAffiches = NB_PAR_PAGE;
    }
    storage.set('filtres', { ...filtres, ...changements });
    mettreAJourDonnees();
    updateVisualisations();
  }

  // ---------------------------------------------------------------------------
  // Callbacks : une fonction par action de l'utilisateur (comme onSelectRegionByNom chez le prof)
  // ---------------------------------------------------------------------------

  function onRecherche(texte) {
    changerFiltres({ recherche: texte.trim() });
  }

  function onSelectMention(mentionId) {
    changerFiltres({ mentionId });
  }

  function onSelectVille(ville) {
    changerFiltres({ ville });
  }

  /**
   * Clic sur une bulle de la carte : choisit cette ville,
   * ou retire le filtre si c'est déjà la ville choisie (deuxième clic = désélection).
   */
  function onClickVille(ville) {
    const { storage } = window.MAINAPP;
    const dejaChoisie = storage.get('filtres').ville === ville;
    onSelectVille(dejaChoisie ? null : ville);
  }

  function onSelectSession(session) {
    changerFiltres({ session });
  }

  function onChangeTri(tri) {
    changerFiltres({ tri });
  }

  function onAfficherPlus() {
    const { storage } = window.MAINAPP;
    changerFiltres({ nbAffiches: storage.get('filtres').nbAffiches + NB_PAR_PAGE }, false);
  }

  function onOuvrirFiche(formationId) {
    const { viz } = window.MAINAPP;
    changerFiltres({ formationId }, false); // false : on garde les masters déjà affichés
    viz.ouvrirFiche();
  }

  function onFermerFiche() {
    const { storage } = window.MAINAPP;
    storage.get('filtres').formationId = null; // plus aucune fiche ouverte
  }

  function onChangePage(ancre) {
    const { viz } = window.MAINAPP;
    viz.afficherPage(ancre === '#a-propos' ? 'a-propos' : 'explorer');
  }

  /**
   * Charge toutes les données depuis l'API, puis affiche la page.
   * Appelée au démarrage, et par le bouton "Réessayer" en cas d'erreur.
   */
  function chargerDonnees() {
    const { network, storage, viz } = window.MAINAPP;
    viz.afficherEtat('chargement');

    // Promesse 1 : entités, puis formations et établissements de droit, puis mentions de droit
    const promesseEntites = network.loadEntities()
      .then(({ academiesById, regionsById, secteursDiscById, disicplinesById, etablissementsByUai, mentionsById }) => {
        storage.set('academiesById', academiesById);
        storage.set('regionsById', regionsById);
        storage.set('secteursDiscById', secteursDiscById);
        storage.set('disicplinesById', disicplinesById);
        storage.set('etablissementsByUai', etablissementsByUai);
        storage.set('mentionsById', mentionsById);
        filtrerMentionsDroit();
        // les établissements doivent être en mémoire avant de les filtrer
        return chargerFormationsEtEtablissementsDroit();
      });

    // Promesse 2 : statistiques (ne dépend pas des entités, donc lancée en même temps)
    const promesseStats = chargerStatsDroit();

    // Promesse 3 : fond de carte de la France (fichier du projet), lui aussi en même temps
    const promesseFondCarte = network.loadFondCarte()
      .then((fondCarte) => storage.set('fondCarte', fondCarte));

    // On attend les trois avant de continuer
    Promise.all([promesseEntites, promesseStats, promesseFondCarte])
      .then(() => {
        const pre = window.MAINAPP.vizDataPreprocessor;

        // Carte : met en place le fond de carte maintenant qu'il est chargé
        viz.updateCarteFond(storage.get('fondCarte'));

        // sessions disponibles (la plus récente en premier)
        const sessions = pre.listerSessions(storage.get('stats').candidatures);
        storage.set('sessions', sessions);

        // villes disponibles (pour la liste déroulante)
        storage.set('villes', pre.listerVilles(storage.get('formationsDroit')));

        // filtres par défaut, calculs, affichage
        storage.set('filtres', filtresParDefaut(sessions[0]));
        mettreAJourDonnees();
        updateVisualisations();
      })
      .catch((erreur) => {
        console.error(erreur);
        viz.afficherEtat('erreur');
      });
  }

  /**
   * Fonction "point d'entrée de l'application", la première qui sera exécutée
   */
  function main() {
    if (!window.MAINAPP) {
      throw new Error('window.MAINAPP non disponible');
    }
    const { viz } = window.MAINAPP;

    // Crée les visualisations vides
    viz.createAdmisFemmes();
    viz.createBarre3D('tauxAcces', '#tauxAcces > .viz', 'jeune');
    viz.createBarre3D('emploiStable', '#emploiStable > .viz', 'costume');
    viz.createCarte(onClickVille);

    // Branche toutes les actions de l'utilisateur sur nos callbacks
    viz.brancherEvenements({
      onRecherche,
      onSelectMention,
      onSelectVille,
      onSelectSession,
      onChangeTri,
      onAfficherPlus,
      onOuvrirFiche,
      onFermerFiche,
      onReessayer: chargerDonnees,
      onReinitialiser: reinitialiserFiltres,
      onChangePage,
    });

    // Affiche la bonne page selon l'adresse (#explorer ou #a-propos), puis charge les données
    onChangePage(window.location.hash);
    chargerDonnees();
  }
  /*
  On doit exécuter main uniquement lorsque le DOM (page web) est "prête", pour que tous les autres scripts soient chargée (et donc toutes les fonctions de window.MAINAPP soient disponibles).
  2 cas de figure sont possible à l'exécution de ce script :
    - le document est déjà complètement chargé, à savoir le document et les sous-ressources dont les scripts sont tous chargés (statut "complete") ou le document est chargé et ses ressources comme les scripts sont chargés en en cours d'exécution (statut "interactive") : on peut alors exécuter main sans risque au prochain "tick" du navigateur (i.e.: on le laisse finir d'exécuter les scripts en attente d'exécution puis on exécute la fonction, en mettant en place un timeout à 1ms)
    - le document n'est pas encore chargé : on met en place une découte d'évènement "DOMContentLoad" qui sera déclenchée une fois la parge en état interactif, et l'on pourra alors éxecter directement la fonction (on enlevera au préalable notre écoute sur l'évènement pour éviter des appels multiples à notre fonction en cas de bug du navigateur)
  */

    // Test de l'état du document
    if (document.readyState === "complete" || document.readyState === "interactive") {
      // Document complète chargé ou presque : on peut exécuter notre fonction main au prochain tick
      setTimeout(main, 1);
    } else {
      // Document pas prêt, mis en place de l'écoute de l'évènement DOMContentLoaded
      // déclaration du handler de l'évènement en amont pour pouvoir y faire référence lorsque l'on se désabonnera de l'écoute
      const onContentLoaded = () => {
        // désabonnement
        document.removeEventListener("DOMContentLoaded", onContentLoaded);
        // appel de main
        main();
      }
      // Mise en place de l'écoute
      document.addEventListener("DOMContentLoaded", onContentLoaded);
    }
}());