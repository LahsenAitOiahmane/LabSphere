# Guide utilisateur LabSphere

Pour le personnel du Centre d'Analyses et de Caractérisation (CAC) de
l'Université Cadi Ayyad. Ce guide explique comment utiliser l'application au
quotidien. Les captures viennent de l'environnement de développement local,
avec des données de test (appareils « E2E … »).

## Sommaire

1. [Se connecter](#1-se-connecter)
2. [Ce que vous voyez selon votre rôle](#2-ce-que-vous-voyez-selon-votre-rôle)
3. [Se repérer dans l'application](#3-se-repérer-dans-lapplication)
4. [Équipements et fiche de vie](#4-équipements-et-fiche-de-vie)
5. [Maintenance : déclarer et suivre une panne](#5-maintenance--déclarer-et-suivre-une-panne)
6. [Étalonnages et qualité](#6-étalonnages-et-qualité)
7. [Stocks](#7-stocks)
8. [Tableau de bord](#8-tableau-de-bord)
9. [Documents](#9-documents)
10. [Alertes et e-mails](#10-alertes-et-e-mails)
11. [Journal d'audit](#11-journal-daudit)
12. [Messages fréquents et solutions](#12-messages-fréquents-et-solutions)

---

## 1. Se connecter

1. Ouvrez LabSphere dans votre navigateur. La page de présentation s'affiche :
   elle explique l'application et ne montre aucune donnée du laboratoire.
2. Cliquez sur **Se connecter** (en haut à droite).
3. Saisissez le nom d'utilisateur et le mot de passe qui vous ont été
   attribués, puis **Se connecter**.

![Page publique](01-page-publique.jpg)

![Page de connexion](02-connexion.jpg)

À la première connexion, LabSphere peut vous demander de choisir un nouveau
mot de passe et, pour la Direction et la Qualité, d'activer la double
authentification (application d'authentification sur téléphone).

Pour vous déconnecter : cliquez sur votre nom en haut à droite, puis
**Se déconnecter**.

## 2. Ce que vous voyez selon votre rôle

Le menu de gauche ne montre que les modules de votre rôle. Le serveur vérifie
aussi chaque demande : un module masqué reste refusé même si l'on tape son
adresse.

| Module                 |  Directeur  |       Qualité        | Responsable de pôle |     Technicien     |    Utilisateur     |
| ---------------------- | :---------: | :------------------: | :-----------------: | :----------------: | :----------------: |
| Tableau de bord        |     oui     |         oui          |          —          |         —          |         —          |
| Équipements            |    tous     |         tous         |  son pôle (écrit)   | son pôle (lecture) | son pôle (lecture) |
| Maintenance            |     oui     |         oui          |      son pôle       |      son pôle      |         —          |
| Étalonnages et qualité |     oui     | décide la conformité |      son pôle       | saisit les mesures |         —          |
| Stocks                 |     oui     |       lecture        |         oui         |  sorties de stock  |         —          |
| Documents              | tous, écrit |     tous, écrit      |  son pôle (écrit)   |  son pôle (écrit)  | son pôle (lecture) |
| Alertes                |  acquitte   |       acquitte       |  acquitte son pôle  |      lecture       |      lecture       |
| Journal d'audit        |     oui     |         oui          |          —          |         —          |         —          |
| Santé de la plateforme |     oui     |          —           |          —          |         —          |         —          |

Après connexion, la Direction et la Qualité arrivent sur le **tableau de
bord** ; les autres rôles sur les **équipements**.

![Menu du technicien](03-menu-technicien.jpg)

Votre nom, votre rôle et votre pôle sont visibles dans le menu en haut à
droite.

## 3. Se repérer dans l'application

- **Menu de gauche** : cliquez sur un module. Le bouton **Replier le menu**
  (en bas) ou **Ctrl + B** le réduit à des icônes.
- **Recherche rapide** : **Ctrl + K** ouvre une palette pour aller directement
  à un module.
- **Fil d'Ariane** en haut : vous indique où vous êtes.
- Chaque page a sa **couleur et sa photo** : vert pour les équipements, orange
  pour la maintenance, violet pour les étalonnages, bleu pour les stocks.
- **Langue** : le sélecteur **FR / ع** en haut à droite (aussi sur la page
  publique) passe toute l'interface en **arabe**, écrite de droite à gauche.
  La page se recharge, vous restez connecté, et le choix est mémorisé sur ce
  navigateur. Les données saisies (noms d'appareils, descriptions) restent
  dans la langue où elles ont été écrites ; les codes et les nombres restent en
  chiffres latins.

  ![Interface en arabe](14-arabe.jpg)

- **Code couleur des états** partout : **vert** = conforme, **orange** = à
  surveiller, **rouge** = action requise. Le texte accompagne toujours la
  couleur.

## 4. Équipements et fiche de vie

![Registre des équipements](04-equipements.jpg)

**Rechercher** : tapez un nom ou un code, choisissez le pôle, le type ou
l'état, puis **Rechercher**. L'adresse de la page garde vos filtres : vous
pouvez la partager.

**Créer un équipement** (Direction, Responsable de pôle) : **Créer un
équipement**, remplissez le nom, le pôle, le type, puis **Enregistrer**. Le
code est attribué automatiquement, par exemple `CAC-CHIM-HPLC-001`.

**Modifier** : **Ouvrir \<code\>**, modifiez, **Enregistrer**. Si quelqu'un a
modifié la fiche entre-temps, LabSphere refuse et vous demande de la
recharger : on ne perd jamais le travail d'un collègue.

**Archiver** (Direction) : passez l'état à _Hors service_, puis _Réformé_,
puis **Archiver**. La fiche reste consultable dans les archives.

### Fiche de vie

**Fiche de vie \<code\>** ouvre toute l'histoire de l'appareil, dans l'ordre :
acquisition, mise en service, pannes, réparations, maintenances,
étalonnages, non-conformités.

![Fiche de vie](05-fiche-de-vie.jpg)

- En haut : **état actuel → cause → prochaine échéance d'étalonnage** avec son
  feu.
- Les chiffres clés : interventions, coût cumulé, indisponibilité, MTTR/MTBF,
  dernier étalonnage.
- Les onglets filtrent par type d'événement ; **Plus récent d'abord** inverse
  l'ordre.
- **Imprimer la fiche** et **Imprimer l'étiquette QR**. Collez l'étiquette sur
  l'appareil : un scan ouvre directement sa fiche (après connexion).

## 5. Maintenance : déclarer et suivre une panne

![Maintenance](06-maintenance.jpg)

Le cycle d'une intervention :

1. **Déclarée** : tout membre du pôle déclare la panne (appareil,
   description, date).
2. **Prise en charge** : le responsable l'assigne à un technicien.
3. **En cours** : le technicien la démarre.
4. **Résolue** : le technicien décrit l'action, le coût, la durée d'arrêt et
   les **pièces utilisées**. Les pièces sont retirées automatiquement du stock.
5. **Validée** : une **autre personne** que celle qui a réparé valide
   (séparation des tâches exigée par la qualité). Elle peut aussi refuser.

Une maintenance **préventive** vient toujours d'un **plan** (onglet _Plans
préventifs_).

## 6. Étalonnages et qualité

![Étalonnages](07-etalonnages.jpg)

1. **Saisir les mesures** : valeur de référence, valeur mesurée, tolérance.
   L'écart et la conformité de chaque point sont calculés.
2. **Soumettre au contrôle qualité** avec le certificat.
3. **Décision (rôle Qualité)** : **Déclarer conforme** ou **Déclarer non
   conforme**. La décision est **signée** ; le panneau _Signature de décision_
   affiche « Empreinte vérifiée ».
   - Conforme : la prochaine échéance du plan est reportée automatiquement.
   - Non conforme : une **fiche de non-conformité** `NC-AAAA-NNN` s'ouvre
     automatiquement.

### Non-conformités et actions correctives (CAPA)

Onglet **Non-conformités**, puis **Ouvrir NC-…** :

![Non-conformité](08-non-conformite.jpg)

1. **Analyser la cause et l'impact**.
2. **Ajouter une action** corrective ou préventive : responsable, échéance,
   description.
3. **Démarrer le traitement**, puis **Terminer** chaque action.
4. **Demander la vérification**, puis **Vérifier et clôturer** (ou **Juger
   inefficace** pour reprendre les actions).

## 7. Stocks

![Stocks](09-stocks.jpg)

- **Catalogue** : recherchez un produit, cochez _Sous le seuil_ pour voir ce
  qu'il faut commander.
- **Ouvrir \<référence\>** : onglets **Lots** et **Mouvements**.
- **Réceptionner un lot** : numéro de lot, quantité, date de péremption.
- **Consommer** : la sortie prend d'abord le lot qui expire le plus tôt
  (méthode FEFO). Indiquez l'intervention liée si c'est une pièce de
  réparation.
- Les **mouvements** ne s'effacent jamais ; la colonne **Intervention**
  montre quelle panne a consommé la pièce.
- Onglet **Lots à échéance** : lots qui périment bientôt.

## 8. Tableau de bord

Réservé à la Direction et à la Qualité.

![Tableau de bord](10-tableau-de-bord.jpg)

- **4 indicateurs avec un feu** : disponibilité du parc, étalonnages à
  échéance, stocks sous le seuil, coût de maintenance. « Non évaluable »
  signifie qu'une donnée manque (par exemple aucun budget défini) : rien
  n'est inventé.
- **Filtres** : période (3, 6 ou 12 mois) et pôle.
- **Graphiques** : survolez une courbe pour lire les valeurs ; le bouton
  **Tableau** affiche les mêmes chiffres en tableau.
- **À traiter en priorité** : pannes ouvertes, étalonnages proches ou
  dépassés, stocks bas, avec un lien vers le module.
- **Exporter (CSV)** : télécharge un fichier qui s'ouvre dans Excel.

## 9. Documents

![Documents](11-documents.jpg)

- **Rechercher** : par nom, catégorie (certificat, manuel, facture, fiche de
  sécurité, rapport, autre) ou équipement ; cochez _Archives_ pour revoir les
  documents archivés.
- **Ajouter un document** : choisissez le fichier, la catégorie, le pôle et,
  si besoin, l'équipement concerné. Fichiers acceptés : **PDF, PNG, JPEG ou
  texte, 10 Mio maximum**. Un fichier trop gros ou d'un autre type est refusé
  tout de suite, avec un message.
- **Nouvelle version** : une nouvelle version ne remplace jamais l'ancienne.
  L'onglet **Versions** garde l'historique complet, et chaque version reste
  téléchargeable.
- **Télécharger** : LabSphere vérifie l'**empreinte SHA-256** du fichier ; un
  fichier modifié en dehors de l'application est refusé.
- **Archiver** : le document sort de la liste mais reste consultable.
- **Certificats d'étalonnage** : dans _Étalonnages_, au moment de soumettre,
  choisissez un PDF déjà enregistré pour l'appareil ou téléversez-le. La
  décision reste liée à **cette version précise**, même si une nouvelle version
  est ajoutée plus tard.

## 10. Alertes et e-mails

![Alertes](12-alertes.jpg)

LabSphere crée les alertes tout seul, à partir des événements des autres
modules : étalonnage dans 30 jours ou expiré, maintenance préventive dans
30 jours ou dépassée, panne critique ou de criticité élevée, non-conformité,
stock faible ou critique, lot proche de la péremption ou périmé.

- **Rouge** = action requise, **orange** = à surveiller. Filtrez par gravité
  et par statut (_Ouvertes_, _Acquittées_).
- **Acquitter** (Direction, Qualité, responsable du pôle) : indique que
  l'alerte a été prise en compte. L'acquittement est inscrit au journal
  d'audit.
- **Recevoir les alertes par e-mail** : nécessite une adresse vérifiée dans
  votre compte (rôles opérationnels).
- **Résumé hebdomadaire** : une fois les e-mails activés, cochez cette case
  pour recevoir chaque semaine un résumé des alertes de la semaine précédente.

En local, les e-mails n'arrivent pas dans une vraie boîte : ils sont capturés
et lisibles sur `http://localhost:8025`.

## 11. Journal d'audit

![Journal d'audit](13-audit.jpg)

Réservé à la Direction et à la Qualité. Chaque création, modification,
nouvelle version, archivage ou acquittement est enregistré **sans
modification possible** : qui, quoi, quand, et l'état **avant / après**.

- Choisissez le **service** (équipements, maintenance, étalonnages, stocks,
  documents, alertes), filtrez par acteur ou action.
- **Avant / après** affiche le détail d'une écriture.
- **Exporter CSV** télécharge toutes les écritures filtrées, pour un audit
  ou une inspection.

## 12. Messages fréquents et solutions

| Message                                              | Ce qu'il faut faire                                                               |
| ---------------------------------------------------- | --------------------------------------------------------------------------------- |
| Accès non autorisé                                   | Le module n'est pas prévu pour votre rôle. Revenez à votre espace.                |
| Session expirée                                      | Reconnectez-vous.                                                                 |
| Conflit : rechargez la fiche                         | Quelqu'un l'a modifiée en même temps : fermez, rouvrez, refaites la modification. |
| La validation doit être faite par une autre personne | Demandez à un collègue (responsable, Direction) de valider.                       |
| Une intervention préventive exige un plan            | Créez d'abord un plan préventif, ou déclarez une intervention corrective.         |
| Nom d'utilisateur ou mot de passe invalide           | Vérifiez la saisie ; après plusieurs erreurs, contactez la Direction.             |
| Fichier trop volumineux : 10 Mio maximum             | Réduisez le fichier (PDF compressé) ou découpez-le.                               |
| Seul un fichier PDF est accepté                      | Un certificat d'étalonnage doit être un PDF.                                      |
