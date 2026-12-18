/**
 * visualisations.js : script chargé de fournir toutes les fonctions de base de manipulation des visualisations. 
 */

// garantie de ne pas polluer l'espace de noms de notre environnement javascript par  l'encapsulation de tout notre script dans l'exécution d'une fonction anonyme
(function () {
  /*
  Comme notre code-source est séparé en différents fichiers, nous rassemblons toutes nos fonctions ou autres données qui doivent être accessibles d'un script à l'autre
  dans une structure (un objet) global nommé MAINAPP. Dans chaque script, nous la créeons si elle n'existe pas, puis nous y déclarerons nos fonctions 
  */
  if (!window.MAINAPP) {
    // Création de MAINAPP
    window.MAINAPP = {};
  }
  // Creation dans MAINAPP de l'objet dédié à la gestion des visualisations
  window.MAINAPP.viz = {};

  /*
  Fonctions et données "privées" : on ne les exporte pas dans MAINAPP, elles n'ont pas pour vocations d'être appellées depuis d'autres script
  */

  // Dictionnaire interne des instance echarts
  const ECHARTS_INSTANCES = {
    salaireHeatmap: null,
    salaireLines: null,
    admisFemmes: null,
    tauxAcces: null,
    emploiStable: null,
    carte: null,
  }

  // Couleurs des barres 3D selon le personnage : une teinte claire (dessus), moyenne (face gauche),
  // foncée (face droite), et une pour le texte
  // (l'étudiant : orange de son sac à dos ; l'homme en costume : bleu de son costume)
  const COULEURS_PERSONNAGE = {
    jeune: { dessus: '#FBD39B', gauche: '#F6A33C', droite: '#DD8628', texte: '#A8601A' },
    costume: { dessus: '#B5D4F4', gauche: '#85B7EB', droite: '#378ADD', texte: '#185FA5' },
  };

  // Taille des personnages au-dessus des barres, en pixels : même hauteur pour les deux,
  // largeur calculée avec les proportions de chaque dessin (viewBox de l'image SVG)
  const HAUTEUR_PERSO = 72;
  const LARGEUR_PERSO = {
    jeune: Math.round(HAUTEUR_PERSO * 39 / 122),
    costume: Math.round(HAUTEUR_PERSO * 36 / 123),
  };

  // Durée du rebond ("boing") du personnage, quand la barre a fini de monter
  const DUREE_REBOND = 900; // en millisecondes

  // Couleurs communes aux repères des graphiques : graduations (gris) et moyenne du droit (marine du site)
  const COULEUR_GRADUATION = '#888780';
  const COULEUR_MOYENNE = '#12263a';

  // Animation en cours de chaque barre 3D (numéro renvoyé par requestAnimationFrame),
  // pour pouvoir l'arrêter si une nouvelle valeur arrive avant la fin
  const ANIMATIONS_BARRES = {};
  const DUREE_ANIMATION = 800; // en millisecondes

  /*
   Fonctions et données "publiques" : exporté pas dans MAINAPP.viz
   */


  /**
   * Créer la structure echart de base de la heatmap des salaires median, sans les données
   * @param {bool} showLoading indique si l'on doit afficher l'indicateur de chargement ou non
   */
  window.MAINAPP.viz.createSalaireHeatmap = function (onClickDiscipline, onClickRegion, showLoading = true) {
    // Si l'instance echart n'existe pas encore, récupère le conteneur du DOM et la créé
    if (!ECHARTS_INSTANCES.salaireHeatmap) {
      const chartDom = document.querySelector('#salaireMedianHeatmap > .viz');
      ECHARTS_INSTANCES.salaireHeatmap = echarts.init(chartDom);
    } else { // Si l'instance existe déjà, la vide de tout contenu
      ECHARTS_INSTANCES.salaireHeatmap.clear();
    }
    // Prépare les options de base
    const option = {
      tooltip: {
        position: 'top'
      },
      grid: {
        width: '60%',
        height: '60%',
        top: '5%',
        left: '20%'
      },
      xAxis: {
        type: 'category',
        splitArea: {
          show: true
        },
        axisLabel: {
          rotate: 60,
          width: 100,
          overflow: 'truncate'
        },
        triggerEvent: true,
      },
      yAxis: {
        type: 'category',
        splitArea: {
          show: true
        },
        triggerEvent: true,
      },
      visualMap: {
        min: 0,
        max: 10,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: '5%'
      },
      series: [
        {
          name: 'salaires medians',
          type: 'heatmap',
          label: {
            show: true
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        }
      ]
    }
    // Met en place l'option
    ECHARTS_INSTANCES.salaireHeatmap.setOption(option);

    // Met en place les écoute d'évènement click
    // xAxis.category : sera une region
    ECHARTS_INSTANCES.salaireHeatmap.on('click', 'xAxis.category', (evt) => {
      onClickRegion(evt.value);
    });
    // yAxis.category : sera une disicpline
    ECHARTS_INSTANCES.salaireHeatmap.on('click', 'yAxis.category', (evt) => {
      onClickDiscipline(evt.value);
    });

    // Affiche l'indicateur de chargement si demandé
    if (showLoading) {
      ECHARTS_INSTANCES.salaireHeatmap.showLoading();
    }

  }

  /**
   * Mets à jour la heatmap des salaire
   * @param {*} regionNoms Liste des noms de région
   * @param {*} disciplineNoms  Liste des noms de régions
   * @param {*} salaires Liste de triplet de valeurs [index de la region d'après regionNoms, index de la disciplines d'après disciplineNoms, salaire]
   */
  window.MAINAPP.viz.updateSalaireHeatmapData = function (regionNoms, disciplineNoms, salaires) {
    // Vérifie que l'instance existe bien
    if (!ECHARTS_INSTANCES.salaireHeatmap) {
      throw new Error("L'instance echarts Salaire Heatmap n'a pas été initialisée");
    }
    // Calcul le min et max des salaires fournis pour la visualMap
    const [minSalaire, maxSalaire] = salaires
      .map(([, , salaire]) => salaire)
      .reduce(([minS, maxS], salaire) => [Math.min(minS, salaire), Math.max(maxS, salaire)],
        [salaires[0][2], salaires[0][2]]);
    // Enleve l'indicateur de chargement si présent
    ECHARTS_INSTANCES.salaireHeatmap.hideLoading();
    // Créer l'option de mise à jour
    const option = {
      xAxis: {
        data: regionNoms,
      },
      yAxis: {
        data: disciplineNoms,
      },
      visualMap: {
        min: minSalaire,
        max: maxSalaire,
      },
      series: [
        {
          name: 'salaires medians',
          data: salaires
        }
      ]

    }
    // met à jour l'option dans la visualisation
    ECHARTS_INSTANCES.salaireHeatmap.setOption(option);
  }

  window.MAINAPP.viz.updateSalaireHeatmapTitle = function (nbRegions, nbDisciplines) {
    const titleDom = document.querySelector('#salaireMedianHeatmap > h3');
    titleDom.textContent = `Carte de chaleur des salaires médians temps plein pour ${nbRegions} region${nbRegions > 1 ? 's' : ''} et ${nbDisciplines} discipline${nbDisciplines > 1 ? 's' : ''}.`;
  }

  window.MAINAPP.viz.createSalaireLines = function (showLoading = true) {
    // Si l'instance echart n'existe pas encore, récupère le conteneur du DOM et la créé
    if (!ECHARTS_INSTANCES.salaireLines) {
      const chartDom = document.querySelector('#salaireLines > .viz');
      ECHARTS_INSTANCES.salaireLines = echarts.init(chartDom);
    } else { // Si l'instance existe déjà, la vide de tout contenu
      ECHARTS_INSTANCES.salaireLines.clear();
    }
    // Prépare les options de base
    const option = {
      tooltip: {
        trigger: 'axis'
      },
      legend: {},
      grid: {
        left: '5%',
        right: '5%',
        bottom: '5%',
        containLabel: false
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
      },
      yAxis: {
        type: 'value'
      },
      series: []
    };
    // Met en place l'option
    ECHARTS_INSTANCES.salaireLines.setOption(option);
    // Affiche l'indicateur de chargement si demandé
    if (showLoading) {
      ECHARTS_INSTANCES.salaireLines.showLoading();
    }
  }

  window.MAINAPP.viz.updateSalaireLinesData = function (legendes, annees, series) {
    // Vérifie que l'instance existe bien
    if (!ECHARTS_INSTANCES.salaireLines) {
      throw new Error("L'instance echarts Salaire lines n'a pas été initialisée");
    }
    // Créer l'option de mise à jour
    const option = {
      legend: {
        data: legendes,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: annees,
      },
      series: series.map(({nom, salaires}) => ({
        name: nom,
        type: 'line',
        connectNulls: true,
        data: salaires,
      }))
    };
     // met à jour l'option dans la visualisation
     ECHARTS_INSTANCES.salaireLines.setOption(option, {
      replaceMerge: ['xAxis', 'series']
     });
  }

  window.MAINAPP.viz.updateSalaireLinesTitle = function (entityName) {
    const titleDom = document.querySelector('#salaireLines > h3');
    titleDom.textContent = `Evolution des salaires médians pour la ${entityName}`;
  }

  /**
   * Crée le donut de la part de femmes parmi les admis, sans données
   */
  window.MAINAPP.viz.createAdmisFemmes = function () {
    // Si l'instance echart n'existe pas encore, récupère le conteneur du DOM et la crée
    if (!ECHARTS_INSTANCES.admisFemmes) {
      const chartDom = document.querySelector('#admisFemmes > .viz');
      ECHARTS_INSTANCES.admisFemmes = echarts.init(chartDom);
    } else { // Si l'instance existe déjà, la vide de tout contenu
      ECHARTS_INSTANCES.admisFemmes.clear();
    }
    // Options de base : un anneau aux parts espacées et arrondies
    const option = {
      tooltip: {
        trigger: 'item',
        formatter: '{b} : {c} %'
      },
      series: [
        {
          name: 'Admis',
          type: 'pie',
          radius: ['55%', '75%'],
          padAngle: 5,
          itemStyle: {
            borderRadius: 10
          },
          label: {
            show: false
          },
          emphasis: {
            scale: false // le cercle ne grossit pas au survol (sinon il cache le texte du centre)
          },
          labelLine: {
            show: false
          },
          data: []
        }
      ]
    };
    ECHARTS_INSTANCES.admisFemmes.setOption(option);
  }

  /**
   * Met à jour le donut
   * @param {Object|null} admis {femmes, hommes} en pourcentages, ou null si les données sont absentes
   */
  window.MAINAPP.viz.updateAdmisFemmes = function (admis) {
    if (!ECHARTS_INSTANCES.admisFemmes) {
      throw new Error("L'instance echarts admisFemmes n'a pas été initialisée");
    }
    let data;
    if (!admis) {
      // Pas de données : un anneau gris avec un message au centre
      data = [{
        value: 1,
        name: 'Non communiqué',
        itemStyle: { color: '#E5E5E5' },
        label: { show: true, position: 'center', formatter: 'Données\nnon disponibles', color: '#888780' }
      }];
    } else {
      data = [
        {
          value: admis.femmes,
          name: 'Femmes',
          itemStyle: { color: '#D4537E' },
          // le texte du centre est porté par la part "Femmes" uniquement (sinon il serait dessiné deux fois)
          label: {
            show: true,
            position: 'center',
            // dernière ligne, plus petite : la moyenne du droit, pour comparer (rien si elle est inconnue)
            formatter: `{icone|}\n{pct|${admis.femmes} %}\n{txt|d'admises}`
              + (admis.moyenneFemmes !== null && admis.moyenneFemmes !== undefined
                ? `\n{moy|moy. droit : ${admis.moyenneFemmes} %}`
                : ''),
            rich: {
              // mêmes proportions que le dessin (viewBox 38 × 125), pour ne pas l'écraser
              icone: { width: 14, height: 46, backgroundColor: { image: 'images/femme.svg' } },
              pct: { fontSize: 28, fontWeight: 'bold', color: '#D4537E', padding: [8, 0, 0, 0] },
              txt: { fontSize: 13, color: '#888780' },
              moy: { fontSize: 11, color: COULEUR_MOYENNE, padding: [4, 0, 0, 0] }
            }
          }
        },
        {
          value: admis.hommes,
          name: 'Hommes',
          itemStyle: { color: '#D3D1C7' }
        }
      ];
    }
    // on ne change que les données : le reste de l'option est conservé
    ECHARTS_INSTANCES.admisFemmes.setOption({ series: [{ data }] });
  }

  /**
   * Fonction privée : les 3 faces visibles d'un cube isométrique, du bas (yBas) jusqu'au haut (yHaut).
   * Sert à la fois pour la barre colorée et pour le cube "fantôme" de 0 à 100 %.
   * @param {number} x centre horizontal du cube, en pixels
   * @param {number} yHaut position en pixels du haut du cube
   * @param {number} yBas position en pixels du bas du cube
   * @param {number} demiLargeur demi-largeur du cube, en pixels
   * @param {number} decalage décalage vertical qui donne l'effet isométrique, en pixels
   * @returns {gauche, droite, dessus} : la liste des 4 coins de chaque face
   */
  function facesCube(x, yHaut, yBas, demiLargeur, decalage) {
    return {
      gauche: [[x - demiLargeur, yHaut], [x, yHaut + decalage], [x, yBas + decalage], [x - demiLargeur, yBas]],
      droite: [[x, yHaut + decalage], [x + demiLargeur, yHaut], [x + demiLargeur, yBas], [x, yBas + decalage]],
      dessus: [[x, yHaut - decalage], [x + demiLargeur, yHaut], [x, yHaut + decalage], [x - demiLargeur, yHaut]],
    };
  }

  /**
   * Fonction privée : courbe d'animation "cubicOut" : démarre vite puis ralentit à la fin.
   * @param {number} t avancement de l'animation, de 0 (début) à 1 (fin)
   */
  function cubicOut(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  /**
   * Fonction privée : effet "boing" du personnage quand il arrive en haut de la barre.
   * Il fait 3 petits sauts de plus en plus bas, et s'étire un peu vers le haut quand il est en l'air
   * (il ne s'écrase jamais : au sol il garde sa taille normale).
   * @param {number} t avancement du rebond, de 0 (début) à 1 (fin)
   * @returns {Object} etirement : 0 = taille normale, positif = étiré ;
   *   saut : hauteur du saut, en pixels
   */
  function rebond(t) {
    const amorti = Math.exp(-3 * t); // les sauts sont de plus en plus bas
    // |sin| fait 3 "bosses" entre t = 0 et t = 1 : un saut par bosse
    const hauteur = amorti * Math.abs(Math.sin(3 * Math.PI * t)); // de 0 (au sol) à 1 (en haut)
    return {
      etirement: 0.06 * hauteur,
      saut: 16 * hauteur
    };
  }

  /**
   * Crée une barre 3D (cube isométrique) surmontée d'un personnage, sans données.
   * La barre "remplit" un cube fantôme qui représente 100 %, avec des graduations 0 / 50 / 100 %
   * à gauche et un repère à la hauteur de la moyenne des masters de droit.
   * @param {string} cle nom de l'instance dans ECHARTS_INSTANCES ('tauxAcces' ou 'emploiStable')
   * @param {string} selecteur sélecteur CSS du conteneur, ex. '#tauxAcces > .viz'
   * @param {string} personnage 'jeune' ou 'costume' (couleurs et image)
   */
  window.MAINAPP.viz.createBarre3D = function (cle, selecteur, personnage) {
    // Si l'instance echart n'existe pas encore, récupère le conteneur du DOM et la crée
    if (!ECHARTS_INSTANCES[cle]) {
      const chartDom = document.querySelector(selecteur);
      ECHARTS_INSTANCES[cle] = echarts.init(chartDom);
    } else { // Si l'instance existe déjà, la vide de tout contenu
      ECHARTS_INSTANCES[cle].clear();
    }
    const couleurs = COULEURS_PERSONNAGE[personnage];
    const DEMI_LARGEUR = 40;  // demi-largeur du cube, en pixels
    const DECALAGE = 20;      // décalage vertical qui donne l'effet 3D isométrique

    const option = {
      // pas d'animation automatique d'ECharts : c'est animerBarre3D qui fait monter la barre
      animation: false,
      // message affiché par-dessus le cube fantôme quand la donnée est absente
      title: {
        show: false,
        text: 'Données\nnon disponibles',
        left: 'center',
        top: 'middle',
        textStyle: { fontSize: 14, fontWeight: 'normal', color: COULEUR_GRADUATION }
      },
      // marge en haut pour le personnage (72 px), son petit saut et le dessus du cube (20 px) à 100 %,
      // marge en bas pour la valeur écrite sous la barre
      grid: { top: 110, bottom: 60, left: 0, right: 0 },
      // axes invisibles : une seule catégorie, valeurs de 0 à 100 %
      xAxis: { type: 'category', data: [''], show: false },
      yAxis: { type: 'value', min: 0, max: 100, show: false },
      series: [
        {
          type: 'custom',
          // renderItem dessine tout à la main.
          // Chaque donnée est [0, valeur, moyenne, avancement du rebond] ;
          // -1 veut dire "pas de valeur" (ECharts gère mal les null)
          renderItem: (params, api) => {
            const valeur = api.value(1);
            const avancementRebond = api.value(3);
            const moyenne = api.value(2);
            // api.coord convertit une valeur (0 à 100 %) en position en pixels dans le graphique
            const x = api.coord([0, 0])[0];
            const yZero = api.coord([0, 0])[1];
            const yCent = api.coord([0, 100])[1];
            const enfants = [];

            // 1. Cube fantôme de 0 à 100 % : il montre la limite des 100 %, que la barre vient remplir.
            // Fond presque transparent et contour en pointillés, de la couleur du personnage.
            const fantome = facesCube(x, yCent, yZero, DEMI_LARGEUR, DECALAGE);
            ['gauche', 'droite', 'dessus'].forEach((face) => {
              enfants.push({
                type: 'polygon',
                shape: { points: fantome[face] },
                style: {
                  fill: couleurs.droite,
                  fillOpacity: 0.08,
                  stroke: couleurs.droite,
                  lineWidth: 1,
                  lineDash: [4, 3]
                }
              });
            });

            // 2. Graduations 0 / 50 / 100 % sur le côté gauche : un petit trait + le texte
            [0, 50, 100].forEach((graduation) => {
              const y = api.coord([0, graduation])[1];
              enfants.push({
                type: 'line',
                shape: { x1: x - DEMI_LARGEUR - 6, y1: y, x2: x - DEMI_LARGEUR - 1, y2: y },
                style: { stroke: COULEUR_GRADUATION, lineWidth: 1 }
              });
              enfants.push({
                type: 'text',
                style: {
                  text: `${graduation} %`,
                  x: x - DEMI_LARGEUR - 9,
                  y,
                  align: 'right',
                  verticalAlign: 'middle',
                  fontSize: 11,
                  fill: COULEUR_GRADUATION
                }
              });
            });

            // Pas de valeur : on s'arrête là (cube fantôme + graduations, et le message du titre)
            if (valeur < 0) {
              return { type: 'group', children: enfants };
            }

            // 3. La barre colorée, du bas jusqu'à la valeur
            const yHaut = api.coord([0, valeur])[1];
            const barre = facesCube(x, yHaut, yZero, DEMI_LARGEUR, DECALAGE);
            enfants.push(
              { type: 'polygon', shape: { points: barre.gauche }, style: { fill: couleurs.gauche } },
              { type: 'polygon', shape: { points: barre.droite }, style: { fill: couleurs.droite } },
              { type: 'polygon', shape: { points: barre.dessus }, style: { fill: couleurs.dessus } }
            );

            // 4. Repère de la moyenne du droit : un trait qui fait le tour des 2 faces avant
            // à la hauteur de la moyenne, et le texte à droite du cube.
            // Il dépend seulement de la moyenne, pas de la valeur animée : il ne bouge donc pas.
            if (moyenne >= 0) {
              const yMoyenne = api.coord([0, moyenne])[1];
              enfants.push({
                type: 'polyline',
                shape: { points: [[x - DEMI_LARGEUR, yMoyenne], [x, yMoyenne + DECALAGE], [x + DEMI_LARGEUR, yMoyenne]] },
                style: { stroke: COULEUR_MOYENNE, lineWidth: 2, fill: null }
              });
              enfants.push({
                type: 'text',
                style: {
                  text: `moy. droit ${moyenne} %`,
                  x: x + DEMI_LARGEUR + 6,
                  y: yMoyenne,
                  align: 'left',
                  verticalAlign: 'middle',
                  fontSize: 12,
                  fill: COULEUR_MOYENNE
                }
              });
            }

            // 5. Personnage debout sur le dessus : ses pieds sont au centre du losange.
            // Pendant le rebond il s'écrase / s'étire (plus haut = moins large) et saute un peu.
            const { etirement, saut } = avancementRebond >= 0 ? rebond(avancementRebond) : { etirement: 0, saut: 0 };
            const hauteur = HAUTEUR_PERSO * (1 + etirement);
            const largeur = LARGEUR_PERSO[personnage] * (1 - etirement / 2);
            enfants.push({
              type: 'image',
              style: {
                image: `images/${personnage}.svg`,
                x: x - largeur / 2,
                y: yHaut - hauteur - saut,
                width: largeur,
                height: hauteur
              }
            });

            // 6. Valeur écrite sous la barre (arrondie, car elle change pendant l'animation)
            enfants.push({
              type: 'text',
              style: {
                text: `${Math.round(valeur)} %`,
                x,
                y: yZero + DECALAGE + 10,
                align: 'center',
                fontSize: 28,
                fontWeight: 'bold',
                fill: couleurs.texte
              }
            });

            return { type: 'group', children: enfants };
          },
          // au départ : pas de valeur ni de moyenne, on ne voit que le cube fantôme
          data: [[0, -1, -1, -1]]
        }
      ]
    };
    ECHARTS_INSTANCES[cle].setOption(option);
  }

  /**
   * Fait monter une barre 3D de 0 jusqu'à sa valeur, avec la courbe cubicOut.
   * Seule la valeur change à chaque image : la moyenne reste fixe, donc son repère ne bouge pas.
   * @param {string} cle nom de l'instance ('tauxAcces' ou 'emploiStable')
   * @param {number} valeur valeur finale, en %
   * @param {number} moyenne moyenne du droit en %, ou -1 si elle est inconnue
   */
  window.MAINAPP.viz.animerBarre3D = function (cle, valeur, moyenne) {
    // arrête l'animation précédente de cette barre, s'il y en a une
    cancelAnimationFrame(ANIMATIONS_BARRES[cle]);
    const debut = performance.now();
    // une "image" de l'animation : calcule la hauteur du moment et redessine la barre.
    // 1re partie : la barre monte (le personnage reste normal, rebond = -1) ;
    // 2e partie : la barre est arrivée, le personnage fait "boing"
    const image = (maintenant) => {
      const temps = maintenant - debut;
      const avancement = Math.min(temps / DUREE_ANIMATION, 1);
      const avancementRebond = temps < DUREE_ANIMATION
        ? -1
        : Math.min((temps - DUREE_ANIMATION) / DUREE_REBOND, 1);
      ECHARTS_INSTANCES[cle].setOption({
        series: [{ data: [[0, valeur * cubicOut(avancement), moyenne, avancementRebond]] }]
      });
      if (avancementRebond < 1) {
        ANIMATIONS_BARRES[cle] = requestAnimationFrame(image);
      }
    };
    ANIMATIONS_BARRES[cle] = requestAnimationFrame(image);
  }

  /**
   * Met à jour une barre 3D
   * @param {string} cle nom de l'instance ('tauxAcces' ou 'emploiStable')
   * @param {Object|null} barre {nom, valeur, moyenne, personnage}, ou null si aucune formation n'est choisie
   */
  window.MAINAPP.viz.updateBarre3D = function (cle, barre) {
    if (!ECHARTS_INSTANCES[cle]) {
      throw new Error(`L'instance echarts ${cle} n'a pas été initialisée`);
    }
    const disponible = barre !== null && barre.valeur !== null;
    ECHARTS_INSTANCES[cle].setOption({ title: { show: !disponible } });
    if (disponible) {
      // la barre monte jusqu'à sa valeur ; -1 = pas de moyenne connue, donc pas de repère
      const moyenne = barre.moyenne === null || barre.moyenne === undefined ? -1 : barre.moyenne;
      window.MAINAPP.viz.animerBarre3D(cle, barre.valeur, moyenne);
    } else {
      // pas de valeur : on arrête une éventuelle animation et on ne garde que le cube fantôme
      cancelAnimationFrame(ANIMATIONS_BARRES[cle]);
      ECHARTS_INSTANCES[cle].setOption({ series: [{ data: [[0, -1, -1, -1]] }] });
    }
  }

  // ===========================================================================
  // Composants HTML : textes, filtres, indicateurs clés, liste, états, fiche
  // Comme updateSalaireHeatmapTitle dans la démo : on récupère un élément de la page
  // et on met à jour son contenu.
  // ===========================================================================

  /**
   * Fonction privée : nombre lisible à la française (1 240), ou "n.c." (non communiqué) s'il est inconnu
   */
  function formatNombre(nombre) {
    return nombre === null || nombre === undefined ? 'n.c.' : nombre.toLocaleString('fr-FR');
  }

  /**
   * Fonction privée : pourcentage lisible (23 %), ou "n.c." s'il est inconnu
   */
  function formatPourcent(valeur) {
    return valeur === null || valeur === undefined ? 'n.c.' : `${valeur} %`;
  }

  /**
   * Fonction privée : "AIX EN PROVENCE" devient "Aix En Provence"
   */
  function formatVille(ville) {
    return (ville || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (tout, separateur, lettre) => separateur + lettre.toUpperCase());
  }

  /**
   * Fonction privée : "DROIT DES AFFAIRES" devient "Droit des affaires"
   */
  function formatMention(mention) {
    const minuscules = (mention || '').toLowerCase();
    return minuscules.charAt(0).toUpperCase() + minuscules.slice(1);
  }

  /**
   * Fonction privée : crée un élément HTML, avec une classe et un texte facultatifs
   */
  function creer(balise, classe = null, texte = null) {
    const element = document.createElement(balise);
    if (classe) {
      element.className = classe;
    }
    if (texte !== null) {
      element.textContent = texte;
    }
    return element;
  }

  /**
   * Met à jour les textes généraux : nombre de masters dans l'introduction, sessions de l'À propos
   * (le nombre de villes est mis à jour par updateCarte)
   * @param {number} nbMasters nombre total de masters de la session
   * @param {Array} sessions sessions disponibles
   */
  window.MAINAPP.viz.updateTextesGeneraux = function (nbMasters, sessions) {
    document.querySelector('#nbMastersIntro').textContent = formatNombre(nbMasters);
    document.querySelector('#aProposSessions').textContent = sessions.join(', ');
  }

  // ===========================================================================
  // Carte "Où sont les masters" : une bulle par ville sur la carte de France
  // (sur le modèle de la démonstration demoMap2.js)
  // ===========================================================================

  // Placement et taille des régions d'outre-mer sur la carte, comme dans la démonstration :
  // elles sont déplacées à gauche de la métropole
  const ZONES_DEPLACEES = {
    Guyane: {
      left: -7.834939110760255,
      top: 48.1885808164957,
      width: 1
    },
    Guadeloupe: {
      left: -7.834939110760255,
      top: 46,
      width: 2
    },
    Martinique: {
      left: -7.834939110760255,
      top: 44,
      width: 1
    },
    Mayotte: {
      left: -7.834939110760255,
      top: 42,
      width: 1
    },
    'La R\u00e9union': {
      left: -7.834939110760255,
      top: 40,
      width: 1
    },
  };

  // ECharts déplace le contour des régions d'outre-mer, mais pas les bulles.
  // On garde donc, pour chaque région déplacée, son rectangle d'origine et l'agrandissement appliqué,
  // pour déplacer nous-mêmes les bulles de la même façon (rempli par updateCarteFond).
  let deplacementsOutreMer = [];

  /**
   * Fonction privée : rectangle (longitudes et latitudes min/max) qui entoure une région du GeoJSON
   * @param {Object} region une "feature" du GeoJSON
   */
  function rectangleRegion(region) {
    const rect = { lonMin: Infinity, lonMax: -Infinity, latMin: Infinity, latMax: -Infinity };
    // les coordonnées sont des tableaux imbriqués (polygones, îles…) : on les parcourt jusqu'aux points [lon, lat]
    const parcourir = (coords) => {
      if (typeof coords[0] === 'number') {
        rect.lonMin = Math.min(rect.lonMin, coords[0]);
        rect.lonMax = Math.max(rect.lonMax, coords[0]);
        rect.latMin = Math.min(rect.latMin, coords[1]);
        rect.latMax = Math.max(rect.latMax, coords[1]);
      } else {
        coords.forEach(parcourir);
      }
    };
    parcourir(region.geometry.coordinates);
    return rect;
  }

  /**
   * Fonction privée : calcule le déplacement de chaque région d'outre-mer, comme le fait ECharts :
   * le coin bas-gauche du rectangle va en (left, top) et la largeur devient width
   * @param {Object} fondCarte régions de France au format GeoJSON
   */
  function calculerDeplacements(fondCarte) {
    return fondCarte.features
      .filter((region) => ZONES_DEPLACEES[region.properties.nom])
      .map((region) => {
        const zone = ZONES_DEPLACEES[region.properties.nom];
        const rect = rectangleRegion(region);
        return { rect, zone, echelle: zone.width / (rect.lonMax - rect.lonMin) };
      });
  }

  /**
   * Fonction privée : position d'une bulle sur la carte.
   * Une bulle dans une région d'outre-mer est déplacée dans son encart, les autres ne bougent pas.
   * @param {Array} coords [longitude, latitude]
   * @returns [longitude, latitude] sur la carte
   */
  function placerSurCarte([lon, lat]) {
    const dep = deplacementsOutreMer.find(({ rect }) => lon >= rect.lonMin && lon <= rect.lonMax
      && lat >= rect.latMin && lat <= rect.latMax);
    if (!dep) {
      return [lon, lat];
    }
    return [
      dep.zone.left + (lon - dep.rect.lonMin) * dep.echelle,
      dep.zone.top + (lat - dep.rect.latMin) * dep.echelle
    ];
  }

  /**
   * Fonction privée : taille de la bulle (en pixels) selon le nombre de masters de la ville,
   * en 3 classes comme la légende de la maquette
   */
  function tailleBulle(nbMasters) {
    if (nbMasters >= 16) {
      return 26;
    }
    if (nbMasters >= 6) {
      return 17;
    }
    return 10;
  }

  /**
   * Fonction privée : génère une donnée "compatible echarts" à partir d'une ville
   * (comme createDataFromCity dans la démonstration)
   * @param {Object} ville {name, ville, value: [longitude, latitude, nombre de masters]}
   * @param {string|null} villeSelectionnee ville choisie dans les filtres, ou null
   */
  function createDataFromVille(ville, villeSelectionnee) {
    const choisie = ville.ville === villeSelectionnee;
    return {
      name: ville.name,   // nom affiché dans l'infobulle
      ville: ville.ville, // valeur brute, renvoyée à main.js au clic
      // [longitude, latitude, nombre de masters], avec l'outre-mer déplacé dans les encarts
      value: [...placerSurCarte(ville.value), ville.value[2]],
      // la ville choisie est un peu plus grosse et en marine, les autres en bleu
      symbolSize: tailleBulle(ville.value[2]) + (choisie ? 6 : 0),
      itemStyle: { color: choisie ? '#12263a' : '#558ef4' }
    };
  }

  /**
   * Fonction privée : crée les options complètes de la carte, sans bulles
   * (comme createFullOption dans la démonstration)
   */
  function createFullOption() {
    return {
      geo: { // système de coordonnées géographique
        map: 'France', // nom de la carte enregistrée avec registerMap
        roam: true, // autorise le déplacement et le zoom avec la souris
        nameProperty: 'nom', // propriété des données de carte qui donne le nom des régions
        itemStyle: {
          areaColor: '#dceef2', // couleur des régions (bleu clair)
          borderColor: '#558ef4' // couleur des frontières (bleu)
        },
        emphasis: { disabled: true } // les régions ne changent pas au survol
      },
      tooltip: { // infobulle au survol d'une bulle : nom de la ville et nombre de masters
        backgroundColor: '#12263a',
        textStyle: { color: '#ffffff' },
        // encodeHTML : le nom vient de l'API, il est affiché comme du texte et jamais comme du code HTML
        formatter: ({ data }) => `${echarts.format.encodeHTML(data.name)}<br/>${data.value[2]} MASTERS`
      },
      series: [
        {
          id: 'villes', // identifiant de la série, pour fusionner les données lors des mises à jour
          name: 'Villes',
          type: 'scatter',
          coordinateSystem: 'geo', // les bulles sont placées avec [longitude, latitude]
          // apparition : les bulles grossissent l'une après l'autre
          animationDelay: (index) => index * 15,
          data: []
        }
      ]
    };
  }

  /**
   * Créer la structure echart de base de la carte, sans fond de carte ni données
   * @param {Function} onClickVille callback de main.js, appelé avec la ville (valeur brute) de la bulle cliquée
   * @param {bool} showLoading indique si l'on doit afficher l'indicateur de chargement ou non
   */
  window.MAINAPP.viz.createCarte = function (onClickVille, showLoading = true) {
    // Si l'instance echart n'existe pas encore, récupère le conteneur du DOM et la créé
    if (!ECHARTS_INSTANCES.carte) {
      const chartDom = document.querySelector('#carte .viz');
      ECHARTS_INSTANCES.carte = echarts.init(chartDom);
    } else { // Si l'instance existe déjà, la vide de tout contenu
      ECHARTS_INSTANCES.carte.clear();
    }
    // Met en place l'écoute d'évènement click sur les bulles
    ECHARTS_INSTANCES.carte.on('click', 'series', (evt) => {
      onClickVille(evt.data.ville);
    });
    // La carte se redimensionne avec la fenêtre
    window.addEventListener('resize', () => ECHARTS_INSTANCES.carte.resize());
    // Affiche l'indicateur de chargement si demandé
    if (showLoading) {
      ECHARTS_INSTANCES.carte.showLoading();
    }
  }

  /**
   * Met en place le fond de carte (les régions de France), une fois qu'il est chargé
   * @param {Object} fondCarte régions de France au format GeoJSON (data/franceRegions.json)
   */
  window.MAINAPP.viz.updateCarteFond = function (fondCarte) {
    // Vérifie que l'instance existe bien
    if (!ECHARTS_INSTANCES.carte) {
      throw new Error("L'instance echarts carte n'a pas été initialisée");
    }
    // Enregistrement de la carte avec la modification du placement et de l'échelle des régions d'outre-mer
    echarts.registerMap('France', fondCarte, ZONES_DEPLACEES);
    // Calcule comment déplacer les bulles d'outre-mer, de la même façon que leurs régions
    deplacementsOutreMer = calculerDeplacements(fondCarte);
    // Masque l'indicateur de chargement
    ECHARTS_INSTANCES.carte.hideLoading();
    // Met en place les options complètes de la carte
    ECHARTS_INSTANCES.carte.setOption(createFullOption());
  }

  /**
   * Met à jour les bulles de la carte et le nombre de villes
   * @param {Array} villes bulles préparées par prepareDataForCarte : [{name, ville, value: [lon, lat, nb]}]
   * @param {string|null} villeSelectionnee ville choisie dans les filtres (valeur brute), ou null
   */
  window.MAINAPP.viz.updateCarte = function (villes, villeSelectionnee) {
    // Vérifie que l'instance existe bien
    if (!ECHARTS_INSTANCES.carte) {
      throw new Error("L'instance echarts carte n'a pas été initialisée");
    }
    // Créer l'option de mise à jour (comme createDeltaOption dans la démonstration) :
    // on ne redonne que la série, avec son id pour la fusionner avec la série existante
    const option = {
      series: [
        {
          id: 'villes',
          data: villes.map((ville) => createDataFromVille(ville, villeSelectionnee))
        }
      ]
    };
    // met à jour l'option dans la visualisation
    ECHARTS_INSTANCES.carte.setOption(option);
    // met à jour le nombre de villes au-dessus de la carte
    document.querySelector('#nbVilles').textContent = formatNombre(villes.length);
  }

  /**
   * Remplit les champs de filtre (une seule fois) et y remet les valeurs des filtres actuels
   * @param {Array} mentions mentions de droit [{id, nom}]
   * @param {Array} villes noms de villes
   * @param {Array} sessions sessions disponibles
   * @param {Object} filtres filtres actuels du storage
   */
  window.MAINAPP.viz.updateFiltres = function (mentions, villes, sessions, filtres) {
    // Mentions : on ne remplit la liste que si elle ne contient encore que "Toutes"
    const selectMention = document.querySelector('#selectMention');
    if (selectMention.options.length === 1) {
      mentions.forEach(({ id, nom }) => selectMention.add(new Option(formatMention(nom), id)));
    }
    // Villes : même principe
    const selectVille = document.querySelector('#selectVille');
    if (selectVille.options.length === 1) {
      villes.forEach((ville) => selectVille.add(new Option(formatVille(ville), ville)));
    }
    // Sessions : un bouton radio par session, créés une seule fois
    const fieldsetSessions = document.querySelector('#sessions');
    if (!fieldsetSessions.querySelector('input')) {
      sessions.forEach((session) => {
        const label = creer('label');
        const radio = creer('input');
        radio.type = 'radio';
        radio.name = 'session';
        radio.value = session;
        label.append(radio, ` ${session}`);
        fieldsetSessions.append(label);
      });
    }
    // On remet dans chaque champ la valeur actuelle des filtres
    document.querySelector('#recherche').value = filtres.recherche;
    selectMention.value = filtres.mentionId === null ? '' : String(filtres.mentionId);
    selectVille.value = filtres.ville === null ? '' : filtres.ville;
    document.querySelector('#selectTri').value = filtres.tri;
    fieldsetSessions.querySelectorAll('input').forEach((radio) => {
      radio.checked = Number(radio.value) === filtres.session;
    });
  }

  /**
   * Met à jour les indicateurs clés
   * @param {Object} indicateurs {nbFormations, capacite, nbCandidats, nbAdmis, tauxAccesGlobal, tauxEmploiStableMoyen}
   */
  window.MAINAPP.viz.updateIndicateursCles = function (indicateurs) {
    document.querySelector('#kpiMasters').textContent = formatNombre(indicateurs.nbFormations);
    document.querySelector('#kpiPlaces').textContent = formatNombre(indicateurs.capacite);
    document.querySelector('#kpiCandidats').textContent = formatNombre(indicateurs.nbCandidats);
    document.querySelector('#kpiAdmis').textContent = formatNombre(indicateurs.nbAdmis);
    document.querySelector('#kpiTauxAcces').textContent = formatPourcent(indicateurs.tauxAccesGlobal);
    document.querySelector('#kpiEmploiStable').textContent = formatPourcent(indicateurs.tauxEmploiStableMoyen);
  }

  /**
   * Met à jour le titre de la liste ("214 masters") et la phrase de rappel des filtres
   * @param {number} nbMasters nombre de masters filtrés
   * @param {Object} filtres filtres actuels
   * @param {Object} mentionsById dictionnaire des mentions
   */
  window.MAINAPP.viz.updateEnteteResultats = function (nbMasters, filtres, mentionsById) {
    document.querySelector('#nbResultats').textContent = formatNombre(nbMasters);
    const morceaux = [
      `Session ${filtres.session}`,
      filtres.mentionId === null ? 'Toutes mentions' : `Mention ${formatMention(mentionsById[filtres.mentionId].nom)}`,
      filtres.ville === null ? 'France entière' : formatVille(filtres.ville),
    ];
    if (filtres.recherche) {
      morceaux.push(`« ${filtres.recherche} »`);
    }
    document.querySelector('#rappelFiltres').textContent = morceaux.join(' · ');
  }

  /**
   * Affiche la liste des masters : un <li><article> par master, limité aux nbAffiches premiers
   * @param {Array} formations formations filtrées et triées
   * @param {number} nbAffiches nombre de masters à montrer
   */
  window.MAINAPP.viz.updateListeMasters = function (formations, nbAffiches) {
    const liste = document.querySelector('#listeMasters');
    liste.replaceChildren(); // vide la liste avant de la reconstruire
    formations.slice(0, nbAffiches).forEach((f) => {
      const titre = f.parcours || formatMention(f.mentionNom); // certains parcours sont vides dans l'API
      const article = creer('article', 'carte-master');
      article.append(creer('p', 'surtitre', `Mention ${formatMention(f.mentionNom)}`));
      article.append(creer('h3', null, titre));
      const lieu = creer('p', 'lieu');
      lieu.append(creer('span', 'etablissement', f.etabNom), creer('span', 'ville', formatVille(f.ville)));
      article.append(lieu);
      // les 3 chiffres de la carte : une liste de définitions <dl>
      const chiffres = creer('dl', 'chiffres');
      [
        ["Taux d'accès", formatPourcent(f.tauxAcces)],
        ['Places', formatNombre(f.capacite)],
        ['Emploi stable', formatPourcent(f.tauxEmploiStable)],
      ].forEach(([libelle, valeur]) => {
        const groupe = creer('div');
        groupe.append(creer('dt', null, libelle), creer('dd', null, valeur));
        chiffres.append(groupe);
      });
      article.append(chiffres);
      // bouton d'ouverture de la fiche : son data-id dira quelle formation ouvrir (étape 4)
      const bouton = creer('button', 'voir-fiche', '→');
      bouton.type = 'button';
      bouton.dataset.id = f.idFormation;
      bouton.setAttribute('aria-label', `Voir la fiche : ${titre}`);
      article.append(bouton);

      const li = creer('li');
      li.append(article);
      liste.append(li);
    });
    // le bouton "Afficher plus" n'apparaît que s'il reste des masters à montrer
    document.querySelector('#boutonPlus').hidden = formations.length <= nbAffiches;
  }

  /**
   * Affiche, dans l'état "aucun résultat", la liste des filtres actifs
   * @param {Object} filtres filtres actuels
   * @param {Object} mentionsById dictionnaire des mentions
   */
  window.MAINAPP.viz.updateFiltresActifs = function (filtres, mentionsById) {
    const libelles = [];
    if (filtres.recherche) {
      libelles.push(`« ${filtres.recherche} »`);
    }
    if (filtres.mentionId !== null) {
      libelles.push(formatMention(mentionsById[filtres.mentionId].nom));
    }
    if (filtres.ville !== null) {
      libelles.push(formatVille(filtres.ville));
    }
    const liste = document.querySelector('#filtresActifs');
    liste.replaceChildren(...libelles.map((libelle) => creer('li', 'pastille', libelle)));
  }

  /**
   * Affiche un seul des états de la zone de résultats et cache les autres
   * @param {string} etat 'chargement' | 'erreur' | 'vide' | 'liste'
   */
  window.MAINAPP.viz.afficherEtat = function (etat) {
    document.querySelector('#chargement').hidden = etat !== 'chargement';
    document.querySelector('#erreur').hidden = etat !== 'erreur';
    document.querySelector('#aucunResultat').hidden = etat !== 'vide';
    document.querySelector('#listeMasters').hidden = etat !== 'liste';
    if (etat !== 'liste') {
      document.querySelector('#boutonPlus').hidden = true;
    }

    // Vidéos des états : seule celle de l'état visible joue (aucune si l'utilisateur réduit les animations)
    const animationsReduites = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('#chargement video, #erreur video, #aucunResultat video').forEach((video) => {
      if (video.parentElement.hidden || animationsReduites) {
        video.pause();
        video.currentTime = 0;
      } else {
        video.play().catch(() => {}); // lecture refusée ou interrompue : on garde l'image fixe
      }
    });
  }

  /**
   * Remplit les textes de la fiche master (les graphiques sont mis à jour à part)
   * @param {Object|null} fiche résultat de prepareDataForFiche, ou null
   * @param {number} session session affichée
   */
  window.MAINAPP.viz.updateFicheTextes = function (fiche, session) {
    if (!fiche) {
      return;
    }
    const f = fiche.formation;
    document.querySelector('#ficheMention').textContent = `Mention ${formatMention(f.mentionNom)}`;
    document.querySelector('#ficheTitre').textContent = f.parcours || formatMention(f.mentionNom);
    document.querySelector('#ficheEtablissement').textContent = f.etabNom;
    document.querySelector('#ficheLieu').textContent = `${formatVille(f.ville)} - Académie de ${f.academieNom}`;
    document.querySelector('#ficheSession').textContent = session;
    document.querySelector('#fichePlaces').textContent = formatNombre(f.capacite);
    document.querySelector('#ficheCandidats').textContent = formatNombre(f.nbCandidats);
    document.querySelector('#fichePropositions').textContent = formatNombre(f.nbPropositions);
    document.querySelector('#ficheAdmis').textContent = formatNombre(f.nbAdmis);
    document.querySelector('#ficheCandidatsParPlace').textContent = formatNombre(f.candidatsParPlace);
    document.querySelector('#ficheRang').textContent = formatNombre(f.rangDernierAppele);
    // note sous l'emploi stable : la source, ou l'absence d'enquête
    let note;
    if (f.anneeEmploiStable === null) {
      note = "Aucune enquête d'insertion n'est disponible pour cet établissement.";
    } else {
      note = "Ce chiffre vaut pour tous les masters de droit de l'établissement, pas seulement pour ce parcours. "
        + `Source : enquête d'insertion ${f.anneeEmploiStable}, ${formatNombre(f.nbReponses)} réponses.`;
      if (f.echantillonFragile) {
        note += ' Échantillon fragile : peu de réponses, chiffre à prendre avec prudence.';
      }
    }
    document.querySelector('#ficheNoteEmploi').textContent = note;
  }

  /**
   * Ouvre la fiche master (panneau <dialog>) et redimensionne ses graphiques
   */
  window.MAINAPP.viz.ouvrirFiche = function () {
    const dialog = document.querySelector('#ficheMaster');
    if (!dialog.open) {
      dialog.showModal();
    }
    // Les graphiques ont été créés pendant que la fiche était fermée, donc invisible et de taille 0 :
    // maintenant qu'elle est visible, on leur demande de recalculer leur taille.
    ['tauxAcces', 'emploiStable', 'admisFemmes'].forEach((cle) => {
      if (ECHARTS_INSTANCES[cle]) {
        ECHARTS_INSTANCES[cle].resize();
      }
    });
  }

  /**
   * Ferme la fiche master
   */
  window.MAINAPP.viz.fermerFiche = function () {
    document.querySelector('#ficheMaster').close();
  }

  /**
   * Met en place les écoutes d'évènements de la page et les relie aux callbacks de main.js
   * @param {Object} callbacks une fonction par action : onRecherche, onSelectMention, onSelectVille,
   *   onSelectSession, onChangeTri, onAfficherPlus, onOuvrirFiche, onFermerFiche,
   *   onReessayer, onReinitialiser, onChangePage
   */
  window.MAINAPP.viz.brancherEvenements = function (callbacks) {
    // Recherche : à l'envoi du formulaire (bouton "Chercher" ou touche Entrée)
    document.querySelector('#formRecherche').addEventListener('submit', (evt) => {
      evt.preventDefault(); // empêche le navigateur de recharger la page
      callbacks.onRecherche(document.querySelector('#recherche').value);
    });
    // Le formulaire des filtres ne doit jamais recharger la page non plus
    document.querySelector('#filtres').addEventListener('submit', (evt) => evt.preventDefault());

    // Filtres : à chaque changement de valeur
    document.querySelector('#selectMention').addEventListener('change', (evt) => {
      callbacks.onSelectMention(evt.target.value === '' ? null : Number(evt.target.value));
    });
    document.querySelector('#selectVille').addEventListener('change', (evt) => {
      callbacks.onSelectVille(evt.target.value === '' ? null : evt.target.value);
    });
    // Sessions : les boutons radio sont créés plus tard par le JS, on écoute donc leur conteneur
    document.querySelector('#sessions').addEventListener('change', (evt) => {
      callbacks.onSelectSession(Number(evt.target.value));
    });
    document.querySelector('#selectTri').addEventListener('change', (evt) => {
      callbacks.onChangeTri(evt.target.value);
    });

    // Liste : "Afficher plus", et "Voir la fiche" sur n'importe quelle carte
    document.querySelector('#boutonPlus').addEventListener('click', () => callbacks.onAfficherPlus());
    document.querySelector('#listeMasters').addEventListener('click', (evt) => {
      const bouton = evt.target.closest('.voir-fiche'); // le bouton cliqué, s'il y en a un
      if (bouton) {
        callbacks.onOuvrirFiche(bouton.dataset.id);
      }
    });

    // Fiche : bouton × ; l'évènement "close" arrive aussi quand on appuie sur Échap
    document.querySelector('#boutonFermerFiche').addEventListener('click', () => window.MAINAPP.viz.fermerFiche());
    document.querySelector('#ficheMaster').addEventListener('close', () => callbacks.onFermerFiche());

    // États : "Réessayer" et "Réinitialiser les filtres"
    document.querySelector('#boutonReessayer').addEventListener('click', () => callbacks.onReessayer());
    document.querySelector('#boutonReinitialiser').addEventListener('click', () => callbacks.onReinitialiser());

    // Navigation : clic sur "Explorer" ou "À propos" (l'ancre de l'adresse change)
    window.addEventListener('hashchange', () => callbacks.onChangePage(window.location.hash));
  }

  /**
   * Affiche une page (Explorer ou À propos) et cache l'autre
   * @param {string} page 'explorer' | 'a-propos'
   */
  window.MAINAPP.viz.afficherPage = function (page) {
    document.querySelector('#explorer').hidden = page !== 'explorer';
    document.querySelector('#a-propos').hidden = page !== 'a-propos';
    // aria-current indique le lien de la page affichée (utile pour le style et les lecteurs d'écran)
    document.querySelectorAll('nav a').forEach((lien) => {
      if (lien.getAttribute('href') === `#${page}`) {
        lien.setAttribute('aria-current', 'page');
      } else {
        lien.removeAttribute('aria-current');
      }
    });
    window.scrollTo(0, 0);
  }
}());
