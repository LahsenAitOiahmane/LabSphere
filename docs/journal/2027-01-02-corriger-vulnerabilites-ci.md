# Corriger les vulnérabilités qui bloquent la CI

Date : 2027-01-02 (Africa/Casablanca). Branche : `mohamed`, à partir de
`5d6b165`. Aucune règle de CI modifiée ou contournée, aucun déploiement.

## Constat

Trois étapes de la CI échouaient sur `5d6b165`, et à l'identique sur `main`
(`535d2fe`) : les avis de sécurité ont été publiés après le choix des versions.

| Étape | Dépendance en cause | Gravité | Version corrigée |
| --- | --- | --- | --- |
| `npm audit --audit-level=high` | `ws`, `parse5` (indirectes, développement) | haute | voir `package-lock.json` |
| Scans Trivy Maven et archives | Spring Boot 4.1.2, CVE-2026-59414 : contournement d'autorisation par barre oblique finale | critique | 4.1.3 |
| Scans Trivy Maven et archives | Tomcat 11.0.27, CVE-2026-118028 : règles `RewriteValve` | critique | 11.0.29 |
| Scan Trivy des paquets système | `glibc` 2.35-0ubuntu3.15, CVE-2026-136270 | haute | 2.35-0ubuntu3.19 |

La dernière ligne n'est apparue qu'après le premier correctif (`097f230`, run
CI 53229895179) : cette étape était ignorée tant que les scans Maven échouaient.

## Modifications

- `pom.xml` : Spring Boot 4.1.3, Tomcat 11.0.29. Les versions forcées de Jackson
  (3.1.7) et du client RabbitMQ (5.34.0) sont retirées : Boot 4.1.3 fournit
  3.1.8 et 5.37.1. Boot fournit encore Tomcat 11.0.27, donc cette version reste
  forcée.
- `frontend/package-lock.json` : `npm audit fix --ignore-scripts`, sans
  `--force` ; `package.json` inchangé.
- `infra/delivery/backend.Dockerfile` et `backend/Dockerfile` : mise à jour de
  `libc6`, `libc-bin` et `locales`, avec contrôle de version minimale comme pour
  `libssl3` ; `infra/delivery/test_runtime_base.py` vérifie ces versions.
- `README.md` et ADR 0003 : versions à jour.

## Validation

| Contrôle | Résultat |
| --- | --- |
| `mvn -B -ntp -T 3 clean verify` (Maven 3.9.16, JDK 21) | **BUILD SUCCESS**, 167 tests, 0 échec |
| 105 bibliothèques d'exécution Maven comparées à la base OSV | **0 vulnérabilité connue** (6 avis avant) |
| `npm ci --ignore-scripts`, `typecheck`, `lint`, `format:check`, `build` | **OK** |
| `npm test` (Vitest) | **42 fichiers, 285 tests OK** |
| `npm audit --audit-level=high` | **OK** ; 11 avis modérés restants (chaîne ESLint) |
| CI sur `097f230` | Frontend, Platform safety, Secret scan et scans Maven **OK** ; scan des paquets système **ÉCHEC** (`glibc`) |

## Limites

- Trivy n'a pas pu être lancé en local (bloqué par Smart App Control de Windows)
  et Docker n'était pas démarré. Les scans Trivy et les images Docker sont donc
  vérifiés seulement par la CI.
- Les 11 avis modérés concernent des outils de développement ; leur correction
  demande `npm audit fix --force`, non appliqué.

## Rollback

`git revert` du commit de cette tâche. Cela réintroduit les deux vulnérabilités
critiques. Aucune donnée ni aucun schéma n'est concerné.
