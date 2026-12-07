# Page de connexion LabSphere v4

Date : 2026-11-12 (Africa/Casablanca). Branche : `sultan`. Non poussé au moment
de cette note.

## Demande

Rendre la page de connexion aussi professionnelle que le reste du site.

## Changements (apparence uniquement)

- `labsphere-v3.css` → `labsphere-v4.css` (nouveau nom pour éviter le cache) :
  - **ordinateur** : photo du laboratoire à gauche, sous le vert foncé de
    l'application, avec l'étiquette « CAC · Université Cadi Ayyad », un grand
    titre et une phrase d'accueil ; formulaire épuré sur panneau blanc à
    droite ;
  - **moins de 1024 px** : la photo devient un bandeau de 176 px au-dessus du
    formulaire ;
  - couleurs alignées sur le site (sarcelle #0f7a6b, encre #121a18), champs
    arrondis, trait de focus vert au lieu du bleu Keycloak, encadré
    d'information.
- `resources/img/labsphere-lab.jpg` : copie locale de la photo du site.
- Textes français/anglais de l'encadré précisés (« vous accéderez uniquement
  aux modules de votre rôle et de votre pôle »).
- Références mises à jour : `theme.properties`, `login_theme.py` (liste fixe
  des fichiers autorisés), `test_login_theme.py`, `check_login_theme.py`,
  `check_public.py`, `LOGIN-THEME.md`.

Inchangé : formulaires natifs Keycloak, mots de passe, MFA, erreurs,
récupération, PKCE, aucun script, aucune ressource externe.

## Validation

| Contrôle                                                 | Résultat                                                                                               |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `unittest` `infra/identity`                              | OK                                                                                                     |
| `infra/identity/check_login_theme.py` (Keycloak jetable) | erreurs, changement de mot de passe, MFA, PKCE, refresh, déconnexion : `…_PASSED` ; conteneur supprimé |
| `frontend/e2e/roles.mjs` (pile locale, 5 rôles)          | `ROLES_E2E_PASSED`                                                                                     |
| Mauvais mot de passe                                     | « Nom d'utilisateur ou mot de passe invalide. » affiché sous le champ                                  |
| Captures 1440 px et 390 px                               | `docs/reports/login-theme/2026-11-12-*.jpg`                                                            |

## Limites

- Le texte d'accueil sur la photo est décoratif (CSS) et reste en français
  même si l'utilisateur choisit l'anglais ; formulaire et messages restent
  traduits.
- **Azure** : rien ne change tant que l'opérateur (Lahsen) n'a pas lancé
  `install_login_theme.py` avec ce code relu (voir `LOGIN-THEME.md`).
  `check_public.py --theme-ready` attend désormais `labsphere-v4.css` et
  échouera sur Azure jusqu'à cette installation.

## Retour arrière

Revenir au commit précédent pour le dossier du thème et les quatre scripts
d'identité ; sur Azure, procédure de retour arrière de `LOGIN-THEME.md`.
