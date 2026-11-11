# Débloquer « Frontend quality » sur la PR #58 : correctif libxslt

Date : 2026-11-12 (Africa/Casablanca). Branche : `sultan`.

## Symptôme

PR #58 (`sultan` → `main`) : « CI / Frontend quality » échoue après environ
4 minutes, sur le push comme sur la PR. « PR metadata / Jira linkage » échoue
aussi.

## Diagnostic (rejoué en local avec les mêmes outils que la CI)

| Étape CI                                     | Résultat local                    |
| -------------------------------------------- | --------------------------------- |
| typecheck, lint, format, tests, build, audit | OK (tests aussi en `TZ=UTC`)      |
| `docker build -f frontend/Dockerfile`        | OK                                |
| `nginx -t` non-root, lecture seule           | OK                                |
| `build-config/check_frontend_image.sh`       | OK                                |
| Trivy 0.76.0, image, HIGH/CRITICAL           | **ÉCHEC : 2 HIGH dans `libxslt`** |

`libxslt` 1.1.43-r3 de l'image `nginx:stable-alpine` épinglée est concernée
par CVE-2026-87636 et CVE-2026-9947 (corrigées en 1.1.43-r4). Ce n'est pas lié
au code de la branche : `main` échouerait de la même façon aujourd'hui.

Remarque Windows : sous Git Bash, lancer le test de fumée avec
`MSYS_NO_PATHCONV=1`, sinon `/dev/null` est réécrit et curl renvoie l'erreur 23.

## Correctif

`frontend/Dockerfile` : ajout de `'libxslt>=1.1.43-r4'` à la liste existante
des paquets corrigés (même mécanisme que SCRUM-127 pour `musl`). Après
reconstruction : Trivy = 0 vulnérabilité HIGH/CRITICAL, test de fumée et
`nginx -t` OK.

## Jira linkage

Le titre de la PR était « Sultan » ; la règle `build-config/verify_pr_metadata.py`
exige une clé `SCRUM-<numéro>` dans le titre. À corriger dans GitHub, par
exemple : `feat(frontend): SCRUM-84 SCRUM-107 SCRUM-95 fiche de vie, QR et tableau de bord`.

## Retour arrière

Retirer la ligne `libxslt` du Dockerfile (déconseillé tant que l'image de base
n'embarque pas elle-même la version corrigée).
