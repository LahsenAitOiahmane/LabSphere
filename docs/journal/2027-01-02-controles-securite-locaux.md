# Contrôles de sécurité locaux, sauvegarde et 12 règles SIEM

Date : 2027-01-02. Branche : `mohamed`, à partir de `b692ff9`.
Tickets : SCRUM-97 et SCRUM-98 (SIEM), SCRUM-99 (ZAP), SCRUM-101 (k6), SCRUM-103 (restauration).
Demande de MAITO : compléter le DevSecOps en local, sans consommer de minutes GitHub Actions.

## Ajouts

- `infra/security/check.py` : une commande pour les scans, les SBOM, la signature, les parcours E2E,
  ZAP, k6 et la sauvegarde. Mode d'emploi : [README](../../infra/security/README.md).
- `infra/security/backup.py` : sauvegarde chiffrée et vrai essai de restauration.
- [Modèle de menaces](../security/threat-model.md) (STRIDE) et
  [bilan DevSecOps](../security/devsecops.md) : en place, preuves, reste à faire.
- SIEM : UC-03, UC-07, UC-10, UC-11 et UC-12. Les 12 règles sont actives.
- CI : deux étapes courtes dans **Platform safety** (tests hors ligne, scan des Dockerfiles). Les
  contrôles longs restent sur le PC.

## Défauts trouvés et corrigés

| Trouvé par | Défaut | Correction |
| --- | --- | --- |
| ZAP | un envoi de fichier mal formé donnait une erreur 500 (85 fois) | réponse 400, avec test ; les fichiers de plus de 10 Mo gardent leur réponse 413 |
| ZAP | Nginx 1.30.8 : 6 failles moyennes, non vues par Trivy | Nginx 1.30.9 |
| ZAP | en-têtes `form-action`, COOP, CORP et Permissions-Policy absents ; version de Nginx visible | `frontend/nginx.conf` |
| Trivy | image de récupération Keycloak sans utilisateur déclaré | `USER 1000` |
| Simulation | UC-10 signalait parfois un redémarrage propre | la règle compare les deux derniers démarrages, sans dépendre du moment |
| ZAP | UC-06 créait une alerte par requête, plus de 2 000 | une alerte par source et par type : 5 alertes en tout pour une attaque complète |
| `check.py` | chaque construction donnait un nouvel identifiant à une image inchangée | attestation horodatée désactivée en local |
| Essais | 42 % des attaques de ZAP n'arrivaient pas à l'API : ports réseau de Windows épuisés | relais placé dans le réseau Docker ; le contrôle échoue au-delà de 5 % de pertes |

## Validation

| Contrôle | Résultat |
| --- | --- |
| `check.py --full` | **7 sur 7** |
| Images | 8 images, 0 faille High ou Critical, 8 SBOM |
| E2E | 8 parcours sur 8 |
| ZAP | 26 743 requêtes, toutes avec réponse : 0 High, 0 Medium, 0 erreur 5xx |
| k6 | 50 utilisateurs, 2 893 requêtes, p95 de 5 ms, 0 erreur |
| Restauration | 154 tables et 19 documents identiques, Keycloak redémarré, 18 s |
| `simulate.py` | **12 règles sur 12** |
| Arrêt propre d'un service pendant 4 minutes | UC-11 déclenchée, UC-10 non : attendu |
| `mvn -pl backend/document-service -am verify` | OK |

Captures : [docs/screenshots](../screenshots/README.md).

## Limites

- Voir celles du [README](../../infra/security/README.md) : compte ZAP peu privilégié, charge mesurée
  sur un PC et un petit jeu de données, signature locale.
- UC-03 et UC-11 sont vérifiées avec un événement simulé ; le calcul des heures est vérifié par de
  vraies lignes de journal, et UC-11 aussi par un arrêt réel du service.
- Le lieu inhabituel n'est pas détecté : les adresses locales n'ont pas de pays.
- Hadolint, Checkov et CodeQL, cités dans le cahier des charges, ne sont pas ajoutés : Trivy et
  Semgrep couvrent déjà les Dockerfiles et le code.

## Rollback

`git revert` du commit. Les sauvegardes et rapports restent dans `.labsphere-local/`. La correction de
`document-service` demande de reconstruire son image.
