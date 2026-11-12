# Page publique et espace de travail selon le rôle

Date : 2026-11-12 (Africa/Casablanca). Branche : `sultan`. Non poussé au moment
de cette note.

## Demande

- Une page d'accueil publique qui présente et explique l'application, avec un
  bouton de connexion, sans menu latéral.
- Après connexion : afficher la personne et son rôle ; le menu latéral ne
  contient que les modules de ce rôle.

## Décisions validées par Sultan

| Menu                   | Directeur | Qualité | Responsable de pôle | Technicien | Utilisateur |
| ---------------------- | :-------: | :-----: | :-----------------: | :--------: | :---------: |
| Tableau de bord        |    oui    |   oui   |          —          |     —      |      —      |
| Équipements            |    oui    |   oui   |         oui         |    oui     |     oui     |
| Maintenance            |    oui    |   oui   |         oui         |    oui     |      —      |
| Étalonnages et qualité |    oui    |   oui   |         oui         |    oui     |      —      |
| Stocks                 |    oui    |   oui   |         oui         |    oui     |      —      |
| Documents, Alertes     |    oui    |   oui   |         oui         |    oui     |     oui     |
| Santé de la plateforme |    oui    |    —    |          —          |     —      |      —      |

Page d'arrivée : tableau de bord pour Directeur et Qualité, registre des
équipements pour les autres. Le logo ramène à cette page d'arrivée.

Nuance signalée : les services autorisent aussi l'Utilisateur à **consulter**
maintenance, étalonnages et stocks (`requireRead`). Le menu les masque comme
convenu ; le serveur reste l'autorité dans tous les cas.

## Changements

- `frontend/src/permissions.ts` : rôles, libellés, modules par rôle, page
  d'arrivée. Source unique pour le menu, la palette de commandes, l'écran
  « Accès non autorisé » et la page publique.
- `frontend/src/LandingPage.tsx` : page publique (barre avec « Se connecter »,
  bannière photo, modules, les 5 rôles et leurs modules, fonctionnement,
  pied de page). Aucune donnée du laboratoire.
- `frontend/src/App.tsx` : visiteur → page publique (ou écran de chargement /
  message si Keycloak ne répond pas) ; personne connectée → menu filtré par
  rôle ; module hors rôle → « Accès non autorisé » ; mode `demo=true`
  inchangé (tout visible avec données fictives, sans connexion).
- `frontend/src/UserMenu.tsx` : nom, initiales, rôle, pôle(s), rôle expliqué,
  « Se déconnecter » (Échap et clic extérieur ferment le menu).
- `auth.ts` / `useSession.ts` : profil d'affichage lu dans le jeton
  (`preferred_username`, nom, `pole_codes`) ; jamais utilisé pour autoriser.
- Registre : boutons « Se déconnecter / Se reconnecter » retirés (menu
  utilisateur commun).
- `OverviewPage` supprimée (remplacée par la page publique).
- `infra/local/role_demo.py` : 3 comptes locaux supplémentaires
  (`demo-quality`, `demo-pole-manager` CHIM, `demo-user` CHIM), mêmes
  garde-fous que `equipment_demo.py`.
- `infra/local/start-all.ps1` / `stop-all.ps1` : démarrage et arrêt locaux en
  une commande (le démarrage crée aussi les 5 comptes).

## Validation (poste Windows)

| Contrôle                                     | Résultat                                      |
| -------------------------------------------- | --------------------------------------------- |
| typecheck, lint, format, build               | OK                                            |
| `vitest --coverage --testTimeout=30000`      | 31 fichiers, 226 tests OK ; couverture 94,2 % |
| `e2e/roles.mjs` (nouveau, vraie pile locale) | `ROLES_E2E_PASSED` (5 rôles, menus attendus)  |
| `e2e/equipment.mjs`                          | `EQUIPMENT_BROWSER_PASSED`                    |
| `e2e/life-record.mjs`                        | `LIFE_RECORD_E2E_PASSED`                      |
| `infra/local` tests unitaires                | 30 OK (4 ignorés)                             |

Notes Windows :

- Lancer Vitest depuis `C:\…` (C majuscule). Ouvert avec `c:\…`, Vitest se
  charge deux fois et tous les fichiers échouent (« failed to find the current
  suite »).
- Avec Docker et 5 services Java en marche, le délai par défaut de 5 s fait
  échouer des tests par dépassement de temps (SCRUM-121) ; ils passent avec
  `--testTimeout=30000`. La CI Linux garde son réglage.
- `start-all.ps1` a été exécuté jusqu'au bout ; `stop-all.ps1` n'a pas encore
  été exécuté (pour ne pas arrêter la pile en cours d'utilisation).

## Retour arrière

Restaurer `App.tsx`, `OverviewPage.tsx`, `EquipmentWorkspace.tsx`,
`useSession.ts` et `auth.ts` depuis le commit précédent ; supprimer
`permissions.ts`, `LandingPage.tsx`, `UserMenu.tsx`, leurs tests et
`e2e/roles.mjs`. Les comptes locaux se suppriment dans la console Keycloak
locale (aucun effet sur Azure).
