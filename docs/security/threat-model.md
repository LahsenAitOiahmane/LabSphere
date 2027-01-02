# Modèle de menaces de LabSphere

Date : 2027-01-02. Périmètre : l'application, son identité (Keycloak), ses données et sa chaîne
de livraison. Méthode : STRIDE, appliquée aux frontières de l'[architecture](../architecture-c4.md).
À relire à chaque nouveau service, nouvelle donnée ou nouvel accès externe.

## Ce qu'il faut protéger

| Bien | Pourquoi |
| --- | --- |
| Certificats, mesures et décisions d'étalonnage | preuves de qualité : une modification cachée fausse un résultat |
| Journal d'audit | dit qui a fait quoi ; sans lui, aucune enquête |
| Comptes, rôles et pôles | donnent accès à tout le reste |
| Stocks et interventions | disponibilité du laboratoire |
| Code, images et secrets | un code modifié contourne toutes les protections |

## Frontières de confiance

```mermaid
flowchart LR
    nav[Navigateur] -->|1. jeton OIDC| gw[API gateway]
    nav -->|2. mot de passe| kc[Keycloak]
    gw -->|3. réseau privé| svc[6 services]
    svc -->|4. un compte par service| data[(PostgreSQL, RabbitMQ, fichiers)]
    dev[Développeur] -->|5. push, PR| ci[GitHub et CI]
```

## Menaces et réponses

Risque restant : **F**aible, **M**oyen, **É**levé.

| Menace (STRIDE) | Protection en place | Vérifiée par | Reste |
| --- | --- | --- | --- |
| Deviner un mot de passe (S) | blocage Keycloak après 5 échecs, PKCE | SIEM UC-01, UC-02, UC-03 | **M** : pas de règle de complexité ni de MFA imposée dans le realm |
| Voler ou réutiliser un jeton (S) | jeton de 5 minutes, audience vérifiée, CSP stricte | `AudienceValidatorTest`, ZAP | F |
| Modifier un certificat ou une mesure validée (T) | versions immuables, empreinte SHA-256, mesures figées | tests des services, essai de restauration | F |
| Effacer le journal d'audit (T, R) | déclencheurs SQL qui refusent modification et suppression | tests des services | **M** : chaque service possède ses tables et pourrait retirer le déclencheur |
| Nier une action (R) | identité Keycloak dans l'audit, copie dans le SIEM | UC-08, tableau « Qui a fait quoi » | F |
| Lire les données d'un autre pôle (I) | contrôle du rôle et du pôle dans chaque service | tests des services, parcours E2E | F |
| Secret dans le code ou les journaux (I) | Gitleaks, fichiers secrets par service, masquage Logstash | CI, `simulate.py` | F |
| Injection SQL ou XSS (T, I) | requêtes paramétrées, React, Semgrep | ZAP, UC-06 | F |
| Dépôt d'un fichier piégé (T) | type contrôlé sur le contenu, 10 Mo, audit | UC-07, ZAP | **M** : pas d'antivirus |
| Saturer l'API (D) | limite de mémoire et de CPU par conteneur | k6 (50 utilisateurs), UC-10, UC-11 | **M** : la limite de débit n'existe que dans le Nginx de la VM |
| Perdre les données (D) | sauvegarde chiffrée et restauration essayée | `check.py --only backup` | **M** : copie sur le même PC tant qu'on ne la déplace pas |
| Se donner un rôle (E) | rôles gérés par Keycloak seulement | UC-04, UC-12 | F |
| S'échapper d'un conteneur (E) | non-root, lecture seule, aucune capacité Linux | `test_apps.py`, Trivy | F |
| Dépendance ou image vulnérable (T, E) | versions épinglées, Trivy, `npm audit`, Dependabot, SBOM signés | CI, `check.py` | F |
| Code poussé sans relecture (T, E) | règles de branche, CODEOWNERS | GitHub | **M** : les règles de `mohamed` sont contournées par les push directs |

## À faire en priorité

1. Imposer la MFA aux rôles DIRECTEUR et QUALITE, et une règle de mot de passe.
2. Retirer aux services la propriété de leur table d'audit (compte de migration séparé).
3. Ajouter une limite de débit dans la gateway.
4. Copier chaque semaine une sauvegarde, et sa clé à part, hors du PC.
5. Supprimer le contournement des règles sur les branches personnelles.

## Hors périmètre

Accès physique au PC, sécurité du poste des utilisateurs, et cloud : Azure n'est plus utilisé.
Tout déploiement partagé demande TLS partout et une nouvelle lecture de ce document.
